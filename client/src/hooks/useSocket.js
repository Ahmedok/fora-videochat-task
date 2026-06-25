import { useState, useEffect, useRef } from 'react';
import { io } from 'socket.io-client';

/**
 * Manages Socket.io connection lifecycle.
 * Connects on mount, disconnects on unmount, tracks connection state and errors.
 *
 * @returns {{ socket: import('socket.io-client').Socket | null, isConnected: boolean, error: string | null }}
 */
export default function useSocket() {
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState(null);
  const socketRef = useRef(null);

  useEffect(() => {
    const s = io({ reconnection: false });
    socketRef.current = s;
    setSocket(s);

    s.on('connect', () => {
      setIsConnected(true);
      setError(null);
    });

    s.on('disconnect', () => {
      setIsConnected(false);
    });

    s.on('connect_error', () => {
      setError('server-unavailable');
      setIsConnected(false);
    });

    return () => {
      s.off('connect');
      s.off('disconnect');
      s.off('connect_error');
      s.disconnect();
      socketRef.current = null;
      setSocket(null);
    };
  }, []);

  return { socket, isConnected, error };
}
