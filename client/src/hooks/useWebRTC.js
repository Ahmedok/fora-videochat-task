import { useState, useEffect, useRef, useCallback } from 'react';
import { ICE_CONFIG } from '../utils/constants';

/**
 * Manages WebRTC peer connections, remote streams, and signalling via Socket.io.
 *
 * @param {import('socket.io-client').Socket | null} socket
 * @param {MediaStream | null} localStream
 * @returns {{
 *   remoteStreams: Map<string, MediaStream>,
 *   peerStates: Map<string, { name: string, audio: boolean, video: boolean }>,
 *   peerConnections: React.MutableRefObject<Map<string, RTCPeerConnection>>,
 *   initConnections: (participants: Array<{ socketId: string, name: string, audio: boolean, video: boolean }>) => void
 * }}
 */
export default function useWebRTC(socket, localStream, externalLocalStreamRef) {
  const peerConnections = useRef(new Map());
  const [remoteStreams, setRemoteStreams] = useState(new Map());
  const [peerStates, setPeerStates] = useState(new Map());

  // Use the external ref from useMediaDevices so socket callbacks always read the latest value
  const localStreamRef = externalLocalStreamRef || useRef(localStream);
  if (!externalLocalStreamRef) {
    localStreamRef.current = localStream;
  }

  /**
   * Create and configure an RTCPeerConnection for a given peer.
   */
  const createPeerConnection = useCallback(
    (peerId, peerName) => {
      // Avoid duplicate connections
      if (peerConnections.current.has(peerId)) {
        return peerConnections.current.get(peerId);
      }

      const pc = new RTCPeerConnection(ICE_CONFIG);

      // Add all local tracks to the connection
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => {
          pc.addTrack(track, localStreamRef.current);
        });
      }

      // --- ICE candidates ---
      pc.onicecandidate = (event) => {
        if (event.candidate && socket) {
          socket.emit('signal:ice-candidate', {
            targetSocketId: peerId,
            candidate: event.candidate,
          });
        }
      };

      // --- Remote tracks ---
      pc.ontrack = (event) => {
        const [remoteStream] = event.streams;
        if (remoteStream) {
          setRemoteStreams((prev) => {
            const next = new Map(prev);
            next.set(peerId, remoteStream);
            return next;
          });
        }
      };

      // --- Connection state monitoring ---
      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'failed' || pc.iceConnectionState === 'closed') {
          // Clean up on connection failure
          pc.close();
          peerConnections.current.delete(peerId);
          setRemoteStreams((prev) => {
            const next = new Map(prev);
            next.delete(peerId);
            return next;
          });
          setPeerStates((prev) => {
            const next = new Map(prev);
            next.delete(peerId);
            return next;
          });
        }
      };

      // Store the connection and peer state
      peerConnections.current.set(peerId, pc);
      setPeerStates((prev) => {
        const next = new Map(prev);
        next.set(peerId, { name: peerName, audio: true, video: true });
        return next;
      });

      return pc;
    },
    [socket],
  );

  /**
   * Called with the list of existing participants when we join a room.
   * We are the "offerer" for every peer already in the room.
   */
  const initConnections = useCallback(
    async (participants) => {
      if (!socket) return;

      for (const { socketId, name, audio, video } of participants) {
        const pc = createPeerConnection(socketId, name);

        // Store the real initial media state from the server
        setPeerStates((prev) => {
          const next = new Map(prev);
          next.set(socketId, { name, audio, video });
          return next;
        });

        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket.emit('signal:offer', {
            targetSocketId: socketId,
            offer: pc.localDescription,
          });
        } catch (err) {
          console.error(`[useWebRTC] Failed to create offer for ${socketId}:`, err);
        }
      }
    },
    [socket, createPeerConnection],
  );

  // ---------------------------------------------------------------------------
  // Socket event handlers
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!socket) return;

    /**
     * A new user joined the room AFTER us.
     * We do NOT create an offer — we wait for their offer.
     */
    const handleRoomJoined = ({ socketId, name, audio, video }) => {
      createPeerConnection(socketId, name);
      setPeerStates((prev) => {
        const next = new Map(prev);
        next.set(socketId, { name, audio, video });
        return next;
      });
    };

    /**
     * Receive an offer — we are the "answerer".
     */
    const handleOffer = async ({ fromSocketId, offer }) => {
      let pc = peerConnections.current.get(fromSocketId);
      if (!pc) {
        // Edge-case: offer arrived before room:joined event
        pc = createPeerConnection(fromSocketId, 'Unknown');
      }

      try {
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('signal:answer', {
          targetSocketId: fromSocketId,
          answer: pc.localDescription,
        });
      } catch (err) {
        console.error(`[useWebRTC] Failed to handle offer from ${fromSocketId}:`, err);
      }
    };

    /**
     * Receive an answer to our earlier offer.
     */
    const handleAnswer = async ({ fromSocketId, answer }) => {
      const pc = peerConnections.current.get(fromSocketId);
      if (!pc) return;

      try {
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
      } catch (err) {
        console.error(`[useWebRTC] Failed to set remote description for ${fromSocketId}:`, err);
      }
    };

    /**
     * Trickle ICE candidate from a peer.
     */
    const handleIceCandidate = async ({ fromSocketId, candidate }) => {
      const pc = peerConnections.current.get(fromSocketId);
      if (!pc) return;

      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.error(`[useWebRTC] Failed to add ICE candidate from ${fromSocketId}:`, err);
      }
    };

    /**
     * A peer left the room.
     */
    const handleUserLeft = ({ socketId }) => {
      const pc = peerConnections.current.get(socketId);
      if (pc) {
        pc.close();
        peerConnections.current.delete(socketId);
      }

      setRemoteStreams((prev) => {
        const next = new Map(prev);
        next.delete(socketId);
        return next;
      });

      setPeerStates((prev) => {
        const next = new Map(prev);
        next.delete(socketId);
        return next;
      });
    };

    /**
     * A peer toggled their audio/video.
     */
    const handleMediaState = ({ socketId, audio, video }) => {
      setPeerStates((prev) => {
        const next = new Map(prev);
        const existing = next.get(socketId);
        next.set(socketId, { ...(existing || {}), audio, video });
        return next;
      });
    };

    socket.on('room:joined', handleRoomJoined);
    socket.on('signal:offer', handleOffer);
    socket.on('signal:answer', handleAnswer);
    socket.on('signal:ice-candidate', handleIceCandidate);
    socket.on('room:user-left', handleUserLeft);
    socket.on('room:media-state', handleMediaState);

    return () => {
      socket.off('room:joined', handleRoomJoined);
      socket.off('signal:offer', handleOffer);
      socket.off('signal:answer', handleAnswer);
      socket.off('signal:ice-candidate', handleIceCandidate);
      socket.off('room:user-left', handleUserLeft);
      socket.off('room:media-state', handleMediaState);
    };
  }, [socket, createPeerConnection]);

  // ---------------------------------------------------------------------------
  // Cleanup all peer connections on unmount
  // ---------------------------------------------------------------------------
  useEffect(() => {
    return () => {
      peerConnections.current.forEach((pc) => pc.close());
      peerConnections.current.clear();
    };
  }, []);

  return { remoteStreams, peerStates, peerConnections, initConnections };
}
