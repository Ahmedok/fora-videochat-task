import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { io as ioClient } from 'socket.io-client';
import { RoomManager } from '../src/RoomManager.js';
import { registerSocketHandlers } from '../src/socketHandlers.js';

describe('Socket Handlers Integration', () => {
  let server, io, roomManager, port;
  let clients = [];

  beforeAll(() => {
    return new Promise((resolve) => {
      server = createServer();
      io = new Server(server, {
        cors: { origin: '*' }
      });
      roomManager = new RoomManager();

      io.on('connection', (socket) => {
        registerSocketHandlers(io, socket, roomManager);
      });

      server.listen(0, () => {
        port = server.address().port;
        resolve();
      });
    });
  });

  afterAll(() => {
    return new Promise((resolve) => {
      io.close(() => {
        server.close(resolve);
      });
    });
  });

  const createClient = (options = {}) => {
    const client = ioClient(`http://localhost:${port}`, {
      'force new connection': true,
      transports: ['websocket'],
      ...options
    });
    clients.push(client);
    return client;
  };

  afterEach(() => {
    roomManager.rooms.clear();
    roomManager.socketToRoom.clear();

    clients.forEach(client => {
      if (client.connected) {
        client.disconnect();
      }
    });
    clients = [];
  });

  it('should successfully join a room and receive acknowledgment', () => {
    const client = createClient();
    const roomId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';
    const name = 'Alice';

    return new Promise((resolve) => {
      client.emit('room:join', { roomId, name }, (res) => {
        expect(res.success).toBe(true);
        expect(res.participants).toEqual([]);
        resolve();
      });
    });
  });

  it('should reject join if room ID is invalid UUID', () => {
    const client = createClient();
    return new Promise((resolve) => {
      client.emit('room:join', { roomId: 'invalid-uuid', name: 'Alice' }, (res) => {
        expect(res.success).toBe(false);
        expect(res.error).toBe('invalid-name');
        resolve();
      });
    });
  });

  it('should reject join if name is invalid', () => {
    const client = createClient();
    const roomId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';
    return new Promise((resolve) => {
      client.emit('room:join', { roomId, name: 'A@B' }, (res) => {
        expect(res.success).toBe(false);
        expect(res.error).toBe('invalid-name');
        resolve();
      });
    });
  });

  it('should reject the 5th participant with room-full error', async () => {
    const roomId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';
    const client1 = createClient();
    const client2 = createClient();
    const client3 = createClient();
    const client4 = createClient();
    const client5 = createClient();

    await new Promise(resolve => client1.emit('room:join', { roomId, name: 'Alice' }, resolve));
    await new Promise(resolve => client2.emit('room:join', { roomId, name: 'Bob' }, resolve));
    await new Promise(resolve => client3.emit('room:join', { roomId, name: 'Charlie' }, resolve));
    await new Promise(resolve => client4.emit('room:join', { roomId, name: 'David' }, resolve));

    const res = await new Promise(resolve => client5.emit('room:join', { roomId, name: 'Eve' }, resolve));
    expect(res.success).toBe(false);
    expect(res.error).toBe('room-full');
  });

  it('should handle joining and leaving broadcasts', () => {
    const roomId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';
    const client1 = createClient();
    const client2 = createClient();

    return new Promise(async (resolve) => {
      let joinedBroadcastReceived = false;
      let systemMessageJoinReceived = false;

      await new Promise(r => client1.emit('room:join', { roomId, name: 'Alice' }, r));

      client1.on('room:joined', (data) => {
        expect(data.name).toBe('Bob');
        expect(data.audio).toBe(true);
        expect(data.video).toBe(true);
        expect(data.socketId).toBeDefined();
        joinedBroadcastReceived = true;
      });

      client1.on('chat:message', (msg) => {
        if (msg.isSystem && msg.text.includes('присоединился')) {
          expect(msg.text).toBe('Bob присоединился к комнате');
          systemMessageJoinReceived = true;
        }
      });

      const joinRes2 = await new Promise(r => client2.emit('room:join', { roomId, name: 'Bob' }, r));
      expect(joinRes2.success).toBe(true);
      expect(joinRes2.participants).toHaveLength(1);
      expect(joinRes2.participants[0].name).toBe('Alice');

      await new Promise(r => setTimeout(r, 100));
      expect(joinedBroadcastReceived).toBe(true);
      expect(systemMessageJoinReceived).toBe(true);

      let leftBroadcastReceived = false;
      let systemMessageLeaveReceived = false;

      client1.off('chat:message');
      client1.on('room:user-left', (data) => {
        expect(data.name).toBe('Bob');
        leftBroadcastReceived = true;
      });

      client1.on('chat:message', (msg) => {
        if (msg.isSystem && msg.text.includes('покинул')) {
          expect(msg.text).toBe('Bob покинул комнату');
          systemMessageLeaveReceived = true;
        }
      });

      client2.emit('room:leave');

      await new Promise(r => setTimeout(r, 100));
      expect(leftBroadcastReceived).toBe(true);
      expect(systemMessageLeaveReceived).toBe(true);

      resolve();
    });
  });

  it('should broadcast chat message and sanitize HTML content', () => {
    const roomId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';
    const client1 = createClient();
    const client2 = createClient();

    return new Promise(async (resolve) => {
      await new Promise(r => client1.emit('room:join', { roomId, name: 'Alice' }, r));
      await new Promise(r => client2.emit('room:join', { roomId, name: 'Bob' }, r));

      client2.on('chat:message', (msg) => {
        if (!msg.isSystem) {
          expect(msg.sender).toBe('Alice');
          expect(msg.text).toBe('&lt;script&gt;hello&lt;&#x2F;script&gt;');
          expect(msg.isSystem).toBe(false);
          resolve();
        }
      });

      client1.emit('chat:message', { text: '<script>hello</script>' });
    });
  });

  it('should receive chat history upon joining', () => {
    const roomId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';
    const client1 = createClient();
    const client2 = createClient();

    return new Promise(async (resolve) => {
      await new Promise(r => client1.emit('room:join', { roomId, name: 'Alice' }, r));
      client1.emit('chat:message', { text: 'Hello' });

      await new Promise(r => setTimeout(r, 100));

      client2.on('chat:history', (history) => {
        expect(history).toHaveLength(2);
        expect(history[0].isSystem).toBe(true);
        expect(history[1].text).toBe('Hello');
        resolve();
      });

      client2.emit('room:join', { roomId, name: 'Bob' });
    });
  });

  it('should broadcast media state changes to other participants', () => {
    const roomId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';
    const client1 = createClient();
    const client2 = createClient();

    return new Promise(async (resolve) => {
      await new Promise(r => client1.emit('room:join', { roomId, name: 'Alice' }, r));
      await new Promise(r => client2.emit('room:join', { roomId, name: 'Bob' }, r));

      client2.on('room:media-state', (data) => {
        expect(data.audio).toBe(false);
        expect(data.video).toBe(false);
        expect(data.socketId).toBeDefined();
        resolve();
      });

      client1.emit('room:media-state', { audio: false, video: false });
    });
  });

  it('should clean up the room when the last participant leaves', () => {
    const roomId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';
    const client = createClient();

    return new Promise(async (resolve) => {
      await new Promise(r => client.emit('room:join', { roomId, name: 'Alice' }, r));
      expect(roomManager.rooms.has(roomId)).toBe(true);

      client.emit('room:leave');
      await new Promise(r => setTimeout(r, 100));

      expect(roomManager.rooms.has(roomId)).toBe(false);
      resolve();
    });
  });

  it('should relay WebRTC signaling within the same room but discard cross-room signaling', () => {
    const roomA = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';
    const roomB = '8a0cda3c-2b6c-4c9c-8acc-1a0c6a2cba5c';
    const client1 = createClient();
    const client2 = createClient();
    const client3 = createClient();

    return new Promise(async (resolve, reject) => {
      await new Promise(r => client1.emit('room:join', { roomId: roomA, name: 'Alice' }, r));
      await new Promise(r => client2.emit('room:join', { roomId: roomA, name: 'Bob' }, r));
      await new Promise(r => client3.emit('room:join', { roomId: roomB, name: 'Charlie' }, r));

      const socketId1 = roomManager.rooms.get(roomA).participants.find(p => p.name === 'Alice').socketId;
      const socketId2Real = roomManager.rooms.get(roomA).participants.find(p => p.name === 'Bob').socketId;
      const socketId3Real = roomManager.rooms.get(roomB).participants.find(p => p.name === 'Charlie').socketId;

      let offerRelayed = false;
      let answerRelayed = false;
      let candidateRelayed = false;

      client2.on('signal:offer', (data) => {
        expect(data.fromSocketId).toBe(socketId1);
        expect(data.offer).toBe('my-offer');
        offerRelayed = true;
      });

      client2.on('signal:answer', (data) => {
        expect(data.fromSocketId).toBe(socketId1);
        expect(data.answer).toBe('my-answer');
        answerRelayed = true;
      });

      client2.on('signal:ice-candidate', (data) => {
        expect(data.fromSocketId).toBe(socketId1);
        expect(data.candidate).toBe('my-candidate');
        candidateRelayed = true;
      });

      client3.on('signal:offer', () => {
        reject(new Error('Cross-room signal received by Client 3'));
      });

      client1.emit('signal:offer', { targetSocketId: socketId2Real, offer: 'my-offer' });
      client1.emit('signal:answer', { targetSocketId: socketId2Real, answer: 'my-answer' });
      client1.emit('signal:ice-candidate', { targetSocketId: socketId2Real, candidate: 'my-candidate' });

      client1.emit('signal:offer', { targetSocketId: socketId3Real, offer: 'malicious-offer' });

      await new Promise(r => setTimeout(r, 150));

      expect(offerRelayed).toBe(true);
      expect(answerRelayed).toBe(true);
      expect(candidateRelayed).toBe(true);
      resolve();
    });
  });
});
