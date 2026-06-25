import { validateName, validateRoomId, sanitizeMessage } from './validation.js';

export function registerSocketHandlers(io, socket, roomManager) {
  socket.on('room:join', ({ roomId, name }, callback) => {
    if (!validateRoomId(roomId) || !validateName(name)) {
      if (typeof callback === 'function') {
        callback({ success: false, error: 'invalid-name' });
      }
      return;
    }

    const res = roomManager.joinRoom(roomId, socket.id, name);
    if (!res.success) {
      if (typeof callback === 'function') {
        callback({ success: false, error: res.error });
      }
      return;
    }

    socket.join(roomId);

    const otherParticipants = res.participants.filter(p => p.socketId !== socket.id);
    if (typeof callback === 'function') {
      callback({
        success: true,
        participants: otherParticipants
      });
    }

    socket.emit('chat:history', res.chatHistory);

    socket.to(roomId).emit('room:joined', {
      socketId: socket.id,
      name,
      audio: true,
      video: true
    });

    const systemMsg = roomManager.addMessage(roomId, null, `${name} присоединился к комнате`, true);
    if (systemMsg) {
      io.to(roomId).emit('chat:message', systemMsg);
    }
  });

  const handleLeave = () => {
    const leaveResult = roomManager.leaveRoom(socket.id);
    if (leaveResult) {
      const { roomId, participant, roomDeleted } = leaveResult;

      socket.to(roomId).emit('room:user-left', {
        socketId: socket.id,
        name: participant.name
      });

      if (!roomDeleted) {
        const systemMsg = roomManager.addMessage(roomId, null, `${participant.name} покинул комнату`, true);
        if (systemMsg) {
          io.to(roomId).emit('chat:message', systemMsg);
        }
      }

      socket.leave(roomId);
    }
  };

  socket.on('room:leave', handleLeave);
  socket.on('disconnect', handleLeave);

  socket.on('room:media-state', ({ audio, video }) => {
    const res = roomManager.updateMediaState(socket.id, audio, video);
    if (res) {
      socket.to(res.roomId).emit('room:media-state', {
        socketId: socket.id,
        audio,
        video
      });
    }
  });

  socket.on('chat:message', ({ text }) => {
    const participant = roomManager.getParticipant(socket.id);
    if (!participant) return;

    const roomId = roomManager.socketToRoom.get(socket.id);
    if (!roomId) return;

    const sanitized = sanitizeMessage(text);
    if (!sanitized) return;

    const msg = roomManager.addMessage(roomId, participant.name, sanitized, false);
    if (msg) {
      io.to(roomId).emit('chat:message', msg);
    }
  });

  socket.on('signal:offer', ({ targetSocketId, offer }) => {
    const senderRoomId = roomManager.socketToRoom.get(socket.id);
    const targetRoomId = roomManager.socketToRoom.get(targetSocketId);
    if (!senderRoomId || senderRoomId !== targetRoomId) return;

    io.to(targetSocketId).emit('signal:offer', {
      fromSocketId: socket.id,
      offer
    });
  });

  socket.on('signal:answer', ({ targetSocketId, answer }) => {
    const senderRoomId = roomManager.socketToRoom.get(socket.id);
    const targetRoomId = roomManager.socketToRoom.get(targetSocketId);
    if (!senderRoomId || senderRoomId !== targetRoomId) return;

    io.to(targetSocketId).emit('signal:answer', {
      fromSocketId: socket.id,
      answer
    });
  });

  socket.on('signal:ice-candidate', ({ targetSocketId, candidate }) => {
    const senderRoomId = roomManager.socketToRoom.get(socket.id);
    const targetRoomId = roomManager.socketToRoom.get(targetSocketId);
    if (!senderRoomId || senderRoomId !== targetRoomId) return;

    io.to(targetSocketId).emit('signal:ice-candidate', {
      fromSocketId: socket.id,
      candidate
    });
  });
}
