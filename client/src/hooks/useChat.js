import { useState, useEffect, useCallback } from 'react';

const MAX_MESSAGE_LENGTH = 1000;

/**
 * Manages chat messages and sending via Socket.io.
 *
 * @param {import('socket.io-client').Socket | null} socket
 * @returns {{
 *   messages: Array<{ id: string, sender: string, text: string, timestamp: string, isSystem: boolean }>,
 *   sendMessage: (text: string) => void
 * }}
 */
export default function useChat(socket) {
  const [messages, setMessages] = useState([]);

  useEffect(() => {
    if (!socket) return;

    /**
     * Server sends the full chat history when we join a room.
     */
    const handleHistory = (history) => {
      setMessages(history);
    };

    /**
     * A new message arrives (from any participant, including system messages).
     */
    const handleMessage = (message) => {
      setMessages((prev) => [...prev, message]);
    };

    socket.on('chat:history', handleHistory);
    socket.on('chat:message', handleMessage);

    return () => {
      socket.off('chat:history', handleHistory);
      socket.off('chat:message', handleMessage);
    };
  }, [socket]);

  /**
   * Send a chat message. Trims whitespace, validates length, then emits to server.
   * @param {string} text
   */
  const sendMessage = useCallback(
    (text) => {
      if (!socket) return;

      const trimmed = text.trim();
      if (!trimmed) return;
      if (trimmed.length > MAX_MESSAGE_LENGTH) return;

      socket.emit('chat:message', { text: trimmed });
    },
    [socket],
  );

  return { messages, sendMessage };
}
