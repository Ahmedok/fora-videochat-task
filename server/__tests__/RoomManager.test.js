import { describe, it, expect, beforeEach } from 'vitest';
import { RoomManager } from '../src/RoomManager.js';

describe('RoomManager', () => {
  let roomManager;

  beforeEach(() => {
    roomManager = new RoomManager();
  });

  describe('constructor', () => {
    it('should initialize empty rooms and socketToRoom maps', () => {
      expect(roomManager.rooms).toBeInstanceOf(Map);
      expect(roomManager.socketToRoom).toBeInstanceOf(Map);
      expect(roomManager.rooms.size).toBe(0);
      expect(roomManager.socketToRoom.size).toBe(0);
    });
  });

  describe('joinRoom', () => {
    const roomId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';

    it('should allow joining a room and create the room if it does not exist', () => {
      const res = roomManager.joinRoom(roomId, 'socket-1', 'Alice');
      expect(res.success).toBe(true);
      expect(res.participants).toHaveLength(1);
      expect(res.participants[0]).toEqual({
        socketId: 'socket-1',
        name: 'Alice',
        audio: true,
        video: true
      });
      expect(res.chatHistory).toEqual([]);
      expect(roomManager.rooms.has(roomId)).toBe(true);
      expect(roomManager.socketToRoom.get('socket-1')).toBe(roomId);
    });

    it('should block 5th participant with room-full error', () => {
      roomManager.joinRoom(roomId, 'socket-1', 'Alice');
      roomManager.joinRoom(roomId, 'socket-2', 'Bob');
      roomManager.joinRoom(roomId, 'socket-3', 'Charlie');
      roomManager.joinRoom(roomId, 'socket-4', 'David');

      const res = roomManager.joinRoom(roomId, 'socket-5', 'Eve');
      expect(res.success).toBe(false);
      expect(res.error).toBe('room-full');
      expect(roomManager.rooms.get(roomId).participants).toHaveLength(4);
      expect(roomManager.socketToRoom.has('socket-5')).toBe(false);
    });
  });

  describe('leaveRoom', () => {
    const roomId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';

    beforeEach(() => {
      roomManager.joinRoom(roomId, 'socket-1', 'Alice');
      roomManager.joinRoom(roomId, 'socket-2', 'Bob');
    });

    it('should remove participant and return correct status', () => {
      const res = roomManager.leaveRoom('socket-1');
      expect(res).not.toBeNull();
      expect(res.roomId).toBe(roomId);
      expect(res.participant.name).toBe('Alice');
      expect(res.roomDeleted).toBe(false);

      expect(roomManager.socketToRoom.has('socket-1')).toBe(false);
      const room = roomManager.getRoom(roomId);
      expect(room.participants).toHaveLength(1);
      expect(room.participants[0].socketId).toBe('socket-2');
    });

    it('should delete the room when the last participant leaves', () => {
      roomManager.leaveRoom('socket-1');
      const res = roomManager.leaveRoom('socket-2');
      expect(res.roomDeleted).toBe(true);
      expect(roomManager.rooms.has(roomId)).toBe(false);
      expect(roomManager.socketToRoom.has('socket-2')).toBe(false);
    });

    it('should return null if socketId is not in any room', () => {
      const res = roomManager.leaveRoom('non-existent');
      expect(res).toBeNull();
    });
  });

  describe('updateMediaState', () => {
    const roomId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';

    beforeEach(() => {
      roomManager.joinRoom(roomId, 'socket-1', 'Alice');
    });

    it('should update audio and video flags', () => {
      const res = roomManager.updateMediaState('socket-1', false, false);
      expect(res).not.toBeNull();
      expect(res.roomId).toBe(roomId);
      expect(res.participant.audio).toBe(false);
      expect(res.participant.video).toBe(false);

      const p = roomManager.getParticipant('socket-1');
      expect(p.audio).toBe(false);
      expect(p.video).toBe(false);
    });

    it('should return null if socketId does not exist', () => {
      const res = roomManager.updateMediaState('non-existent', false, false);
      expect(res).toBeNull();
    });
  });

  describe('addMessage', () => {
    const roomId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';

    beforeEach(() => {
      roomManager.joinRoom(roomId, 'socket-1', 'Alice');
    });

    it('should append message to chatHistory and return it', () => {
      const msg = roomManager.addMessage(roomId, 'Alice', 'Hello world', false);
      expect(msg).not.toBeNull();
      expect(msg.id).toBeDefined();
      expect(msg.sender).toBe('Alice');
      expect(msg.text).toBe('Hello world');
      expect(msg.isSystem).toBe(false);
      expect(msg.timestamp).toBeLessThanOrEqual(Date.now());

      const room = roomManager.getRoom(roomId);
      expect(room.chatHistory).toHaveLength(1);
      expect(room.chatHistory[0]).toEqual(msg);
    });

    it('should return null if room does not exist', () => {
      const msg = roomManager.addMessage('non-existent', 'Alice', 'Hello', false);
      expect(msg).toBeNull();
    });
  });

  describe('getRoom, getRoomBySocketId, getParticipant', () => {
    const roomId = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';

    beforeEach(() => {
      roomManager.joinRoom(roomId, 'socket-1', 'Alice');
    });

    it('should get room by roomId', () => {
      const room = roomManager.getRoom(roomId);
      expect(room).not.toBeNull();
      expect(room.roomId).toBe(roomId);
    });

    it('should return null if room not found', () => {
      expect(roomManager.getRoom('non-existent')).toBeNull();
    });

    it('should get room by socketId', () => {
      const room = roomManager.getRoomBySocketId('socket-1');
      expect(room).not.toBeNull();
      expect(room.roomId).toBe(roomId);
    });

    it('should return null for getRoomBySocketId if socketId not found', () => {
      expect(roomManager.getRoomBySocketId('non-existent')).toBeNull();
    });

    it('should get participant by socketId', () => {
      const p = roomManager.getParticipant('socket-1');
      expect(p).not.toBeNull();
      expect(p.name).toBe('Alice');
    });

    it('should return null for getParticipant if socketId not found', () => {
      expect(roomManager.getParticipant('non-existent')).toBeNull();
    });
  });
});
