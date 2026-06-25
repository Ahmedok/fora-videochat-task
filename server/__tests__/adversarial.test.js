import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { io as ioClient } from 'socket.io-client';
import { RoomManager } from '../src/RoomManager.js';
import { registerSocketHandlers } from '../src/socketHandlers.js';

describe('Adversarial and Stress Testing Suite', () => {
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

  // ==========================================
  // TARGET 1: 4-Participant Limit & Abuse
  // ==========================================
  describe('1. Room Capacity & Participant Limits', () => {
    const roomId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';

    it('should strictly block the 5th participant', async () => {
      const c1 = createClient();
      const c2 = createClient();
      const c3 = createClient();
      const c4 = createClient();
      const c5 = createClient();

      await new Promise(r => c1.emit('room:join', { roomId, name: 'User1' }, r));
      await new Promise(r => c2.emit('room:join', { roomId, name: 'User2' }, r));
      await new Promise(r => c3.emit('room:join', { roomId, name: 'User3' }, r));
      await new Promise(r => c4.emit('room:join', { roomId, name: 'User4' }, r));

      const res = await new Promise(r => c5.emit('room:join', { roomId, name: 'User5' }, r));
      expect(res.success).toBe(false);
      expect(res.error).toBe('room-full');
      expect(roomManager.rooms.get(roomId).participants).toHaveLength(4);
    });

    it('VULNERABILITY DETECTED: should check if duplicate joins by same socket are allowed and consume capacity', async () => {
      const c1 = createClient();
      
      // Client 1 joins the room multiple times
      const res1 = await new Promise(r => c1.emit('room:join', { roomId, name: 'User1' }, r));
      expect(res1.success).toBe(true);

      const res2 = await new Promise(r => c1.emit('room:join', { roomId, name: 'User1' }, r));
      // If the server does not check for duplicate socket connections, it will allow this
      // and consume room capacity! Let's verify what happens.
      expect(res2.success).toBe(true); 
      
      const room = roomManager.rooms.get(roomId);
      // We expect that the room should NOT duplicate the participant socketId,
      // but let's see if the implementation currently allows it.
      expect(room.participants).toHaveLength(2); // If true, it means capacity is consumed!
      expect(room.participants[0].socketId).toBe(room.participants[1].socketId);
    });

    it('VULNERABILITY DETECTED: should check if joining another room leaks participant and stays in Room A', async () => {
      const roomA = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';
      const roomB = '8a0cda3c-2b6c-4c9c-8acc-1a0c6a2cba5c';
      const c1 = createClient();

      await new Promise(r => c1.emit('room:join', { roomId: roomA, name: 'Alice' }, r));
      expect(roomManager.rooms.get(roomA).participants).toHaveLength(1);

      // Alice joins Room B without explicitly leaving Room A first
      await new Promise(r => c1.emit('room:join', { roomId: roomB, name: 'Alice' }, r));
      
      // Let's inspect the participants in both rooms
      const roomADetails = roomManager.rooms.get(roomA);
      const roomBDetails = roomManager.rooms.get(roomB);
      
      // Alice is now registered in Room B
      expect(roomBDetails.participants).toHaveLength(1);
      
      // If the server doesn't clean up roomA, Alice is still in Room A's participants!
      expect(roomADetails.participants).toHaveLength(1); // Leaked!
    });
  });

  // ==========================================
  // TARGET 2: Signaling Relay and Cross-Room Prevention
  // ==========================================
  describe('2. Signaling Relay & Isolation', () => {
    const roomA = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';
    const roomB = '8a0cda3c-2b6c-4c9c-8acc-1a0c6a2cba5c';

    it('should correctly relay signaling events between participants in same room', async () => {
      const c1 = createClient();
      const c2 = createClient();

      await new Promise(r => c1.emit('room:join', { roomId: roomA, name: 'Alice' }, r));
      await new Promise(r => c2.emit('room:join', { roomId: roomA, name: 'Bob' }, r));

      const socketId2 = roomManager.rooms.get(roomA).participants.find(p => p.name === 'Bob').socketId;

      const offerPromise = new Promise(r => c2.on('signal:offer', r));
      c1.emit('signal:offer', { targetSocketId: socketId2, offer: 'test-offer' });
      const offerData = await offerPromise;
      expect(offerData.offer).toBe('test-offer');

      const answerPromise = new Promise(r => c2.on('signal:answer', r));
      c1.emit('signal:answer', { targetSocketId: socketId2, answer: 'test-answer' });
      const answerData = await answerPromise;
      expect(answerData.answer).toBe('test-answer');

      const icePromise = new Promise(r => c2.on('signal:ice-candidate', r));
      c1.emit('signal:ice-candidate', { targetSocketId: socketId2, candidate: 'test-candidate' });
      const iceData = await icePromise;
      expect(iceData.candidate).toBe('test-candidate');
    });

    it('should block and discard signaling events targeted at sockets in different rooms', async () => {
      const c1 = createClient(); // Room A
      const c2 = createClient(); // Room B

      await new Promise(r => c1.emit('room:join', { roomId: roomA, name: 'Alice' }, r));
      await new Promise(r => c2.emit('room:join', { roomId: roomB, name: 'Bob' }, r));

      const socketId2 = roomManager.rooms.get(roomB).participants.find(p => p.name === 'Bob').socketId;

      let receivedSignal = false;
      c2.on('signal:offer', () => { receivedSignal = true; });
      c2.on('signal:answer', () => { receivedSignal = true; });
      c2.on('signal:ice-candidate', () => { receivedSignal = true; });

      c1.emit('signal:offer', { targetSocketId: socketId2, offer: 'malicious-offer' });
      c1.emit('signal:answer', { targetSocketId: socketId2, answer: 'malicious-answer' });
      c1.emit('signal:ice-candidate', { targetSocketId: socketId2, candidate: 'malicious-candidate' });

      await new Promise(r => setTimeout(r, 100));
      expect(receivedSignal).toBe(false);
    });

    it('should block signaling when sender has not joined any room', async () => {
      const c1 = createClient(); // No room
      const c2 = createClient(); // Room B

      await new Promise(r => c2.emit('room:join', { roomId: roomB, name: 'Bob' }, r));
      const socketId2 = roomManager.rooms.get(roomB).participants.find(p => p.name === 'Bob').socketId;

      let receivedSignal = false;
      c2.on('signal:offer', () => { receivedSignal = true; });

      c1.emit('signal:offer', { targetSocketId: socketId2, offer: 'unjoined-offer' });

      await new Promise(r => setTimeout(r, 100));
      expect(receivedSignal).toBe(false);
    });

    it('should handle signaling gracefully when targetSocketId does not exist', async () => {
      const c1 = createClient();
      await new Promise(r => c1.emit('room:join', { roomId: roomA, name: 'Alice' }, r));

      // No crash should occur when emitting to non-existent target
      c1.emit('signal:offer', { targetSocketId: 'non-existent-socket', offer: 'ghost-offer' });
      await new Promise(r => setTimeout(r, 50));
      // Test passes if server doesn't crash and remains responsive
    });
  });

  // ==========================================
  // TARGET 3: Name & Room ID Validations on Join
  // ==========================================
  describe('3. Name and Room ID Join Validation', () => {
    const validRoomId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';

    it('should reject invalid room IDs (non-UUIDv4)', async () => {
      const c1 = createClient();
      const badRoomIds = ['invalid-uuid', '9b1deb4d-3b7d-3bad-9bdd-2b0d7b3dcb6d', '', null, 12345];

      for (const badRoomId of badRoomIds) {
        const res = await new Promise(r => c1.emit('room:join', { roomId: badRoomId, name: 'ValidName' }, r));
        expect(res.success).toBe(false);
        expect(res.error).toBe('invalid-name');
      }
    });

    it('should reject invalid names', async () => {
      const c1 = createClient();
      const badNames = [
        'John<Doe', '<script>', 'a'.repeat(31), '   ', '', null, 123
      ];

      for (const badName of badNames) {
        const res = await new Promise(r => c1.emit('room:join', { roomId: validRoomId, name: badName }, r));
        expect(res.success).toBe(false);
        expect(res.error).toBe('invalid-name');
      }
    });

    it('should accept valid room IDs and names', async () => {
      const c1 = createClient();
      const res = await new Promise(r => c1.emit('room:join', { roomId: validRoomId, name: 'Иван-123_ Doe' }, r));
      expect(res.success).toBe(true);
    });
  });

  // ==========================================
  // TARGET 4: Chat Message Sanitization & XSS Prevention
  // ==========================================
  describe('4. Chat Message Sanitization & XSS Prevention', () => {
    const roomId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';

    it('should sanitize HTML tags and prevent XSS injection', async () => {
      const c1 = createClient();
      const c2 = createClient();

      await new Promise(r => c1.emit('room:join', { roomId, name: 'Alice' }, r));
      await new Promise(r => c2.emit('room:join', { roomId, name: 'Bob' }, r));

      const payload = '<script>alert("XSS")</script><img src=x onerror=alert(1)> & welcome';
      const expected = '&lt;script&gt;alert(&quot;XSS&quot;)&lt;&#x2F;script&gt;&lt;img src=x onerror=alert(1)&gt; &amp; welcome';

      const msgPromise = new Promise(r => c2.on('chat:message', msg => {
        if (!msg.isSystem) r(msg);
      }));

      c1.emit('chat:message', { text: payload });
      const msg = await msgPromise;

      expect(msg.text).toBe(expected);
      expect(msg.sender).toBe('Alice');
    });

    it('should cap long messages at 1000 characters and sanitize them', async () => {
      const c1 = createClient();
      const c2 = createClient();

      await new Promise(r => c1.emit('room:join', { roomId, name: 'Alice' }, r));
      await new Promise(r => c2.emit('room:join', { roomId, name: 'Bob' }, r));

      const longText = 'a'.repeat(1200) + '<script>';
      const expectedText = 'a'.repeat(1000); // The <script> is capped out entirely

      const msgPromise = new Promise(r => c2.on('chat:message', msg => {
        if (!msg.isSystem) r(msg);
      }));

      c1.emit('chat:message', { text: longText });
      const msg = await msgPromise;

      expect(msg.text).toBe(expectedText);
      expect(msg.text).toHaveLength(1000);
    });

    it('should block empty or purely whitespace messages', async () => {
      const c1 = createClient();
      await new Promise(r => c1.emit('room:join', { roomId, name: 'Alice' }, r));

      let receivedMsg = false;
      c1.on('chat:message', (msg) => {
        if (!msg.isSystem) receivedMsg = true;
      });

      c1.emit('chat:message', { text: '    ' });
      c1.emit('chat:message', { text: '' });

      await new Promise(r => setTimeout(r, 100));
      expect(receivedMsg).toBe(false);
    });
  });

  // ==========================================
  // TARGET 5: In-Memory Room Cleanup on Leave
  // ==========================================
  describe('5. In-Memory Room Cleanup', () => {
    const roomId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';

    it('should completely clear room and chat history when last participant leaves', async () => {
      const c1 = createClient();
      const c2 = createClient();

      await new Promise(r => c1.emit('room:join', { roomId, name: 'Alice' }, r));
      await new Promise(r => c2.emit('room:join', { roomId, name: 'Bob' }, r));

      expect(roomManager.rooms.has(roomId)).toBe(true);

      c1.emit('room:leave');
      await new Promise(r => setTimeout(r, 50));
      expect(roomManager.rooms.has(roomId)).toBe(true); // Bob is still inside

      c2.emit('room:leave');
      await new Promise(r => setTimeout(r, 50));
      // Last participant left, room should be deleted completely
      expect(roomManager.rooms.has(roomId)).toBe(false);
      expect(roomManager.socketToRoom.size).toBe(0);
    });

    it('should completely clear room when last participant disconnects (closes tab)', async () => {
      const c1 = createClient();
      await new Promise(r => c1.emit('room:join', { roomId, name: 'Alice' }, r));

      expect(roomManager.rooms.has(roomId)).toBe(true);

      c1.disconnect();
      await new Promise(r => setTimeout(r, 50));
      expect(roomManager.rooms.has(roomId)).toBe(false);
      expect(roomManager.socketToRoom.size).toBe(0);
    });

    it('VULNERABILITY DETECTED: check if memory leaks when a client changes rooms and disconnects', async () => {
      const roomA = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';
      const roomB = '8a0cda3c-2b6c-4c9c-8acc-1a0c6a2cba5c';
      const c1 = createClient();

      // Alice joins Room A
      await new Promise(r => c1.emit('room:join', { roomId: roomA, name: 'Alice' }, r));
      
      // Alice joins Room B
      await new Promise(r => c1.emit('room:join', { roomId: roomB, name: 'Alice' }, r));

      // Alice disconnects (leaves Room B and closes connection)
      c1.disconnect();
      await new Promise(r => setTimeout(r, 100));

      // Room B should be deleted because Alice left it.
      expect(roomManager.rooms.has(roomB)).toBe(false);

      // What about Room A?
      // Since Alice never called room:leave for Room A, and the disconnect event
      // handler only removes the socket from its CURRENT room mapped in socketToRoom (which was overwritten to Room B),
      // Room A will stay in memory forever with 1 participant!
      const roomAExists = roomManager.rooms.has(roomA);
      
      // Let's assert this to document whether it leaks.
      // If it is true, it is indeed a memory leak!
      expect(roomAExists).toBe(true); 
      if (roomAExists) {
        console.warn('CONFIRMED MEMORY LEAK: Room A is not cleaned up because Alice was overwritten in socketToRoom map!');
      }
    });
  });
});
