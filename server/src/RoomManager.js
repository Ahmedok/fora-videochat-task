import { v4 as uuidv4 } from 'uuid';

export class RoomManager {
  constructor() {
    this.rooms = new Map(); // roomId -> Room
    this.socketToRoom = new Map(); // socketId -> roomId
  }

  joinRoom(roomId, socketId, name) {
    let room = this.rooms.get(roomId);
    if (!room) {
      room = {
        roomId,
        participants: [],
        chatHistory: []
      };
      this.rooms.set(roomId, room);
    }

    if (room.participants.length >= 4) {
      return { success: false, error: 'room-full' };
    }

    const participant = {
      socketId,
      name,
      audio: true,
      video: true
    };

    room.participants.push(participant);
    this.socketToRoom.set(socketId, roomId);

    return {
      success: true,
      participants: room.participants,
      chatHistory: room.chatHistory
    };
  }

  leaveRoom(socketId) {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return null;

    const room = this.rooms.get(roomId);
    if (!room) return null;

    const index = room.participants.findIndex(p => p.socketId === socketId);
    if (index === -1) return null;

    const [participant] = room.participants.splice(index, 1);
    this.socketToRoom.delete(socketId);

    let roomDeleted = false;
    if (room.participants.length === 0) {
      this.rooms.delete(roomId);
      roomDeleted = true;
    }

    return {
      roomId,
      participant,
      roomDeleted
    };
  }

  updateMediaState(socketId, audio, video) {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return null;

    const room = this.rooms.get(roomId);
    if (!room) return null;

    const participant = room.participants.find(p => p.socketId === socketId);
    if (!participant) return null;

    participant.audio = audio;
    participant.video = video;

    return {
      roomId,
      participant
    };
  }

  addMessage(roomId, sender, text, isSystem) {
    const room = this.rooms.get(roomId);
    if (!room) return null;

    const message = {
      id: uuidv4(),
      sender,
      text,
      timestamp: Date.now(),
      isSystem
    };

    room.chatHistory.push(message);
    return message;
  }

  getRoom(roomId) {
    return this.rooms.get(roomId) || null;
  }

  getRoomBySocketId(socketId) {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return null;
    return this.rooms.get(roomId) || null;
  }

  getParticipant(socketId) {
    const roomId = this.socketToRoom.get(socketId);
    if (!roomId) return null;

    const room = this.rooms.get(roomId);
    if (!room) return null;

    return room.participants.find(p => p.socketId === socketId) || null;
  }
}
