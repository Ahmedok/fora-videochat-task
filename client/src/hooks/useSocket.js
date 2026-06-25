import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

/**
 * Manages Socket.io connection lifecycle.
 * Connects on mount, disconnects on unmount, tracks connection state and errors.
 *
 * @returns {{ socket: import('socket.io-client').Socket | null, isConnected: boolean, error: string | null }}
 */
export default function useSocket() {
  const socketRef = useRef(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    const socket = io({ reconnection: false });
    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
      setError(null);
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('connect_error', () => {
      setError('server-unavailable');
      setIsConnected(false);
    });

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('connect_error');
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  return { socket: socketRef.current, isConnected, error };
}
