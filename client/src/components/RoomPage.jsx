import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useRoom } from '../context/RoomContext.jsx';
import useSocket from '../hooks/useSocket.js';
import useMediaDevices from '../hooks/useMediaDevices.js';
import useWebRTC from '../hooks/useWebRTC.js';
import useChat from '../hooks/useChat.js';
import VideoGrid from './VideoGrid.jsx';
import SelfView from './SelfView.jsx';
import ControlBar from './ControlBar.jsx';
import ChatPanel from './ChatPanel.jsx';
import ErrorScreen from './ErrorScreen.jsx';

function RoomPage() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { dispatch } = useRoom();

  // Read name from navigation state ONCE, then clear it so refresh doesn't auto-rejoin
  const nameRef = useRef(location.state?.name || null);
  const name = nameRef.current;

  // Clear history state immediately to prevent persistence across refresh
  useEffect(() => {
    if (location.state?.name) {
      window.history.replaceState({}, '');
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Redirect to lobby if no name
  useEffect(() => {
    if (!name) {
      navigate(`/?join=${roomId}`, { replace: true });
    }
  }, [name, roomId, navigate]);

  // State
  const [roomError, setRoomError] = useState(null); // 'room-full' | 'server-unavailable' | null
  const [joined, setJoined] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const joinedRef = useRef(false);
  const pendingParticipants = useRef(null);

  // Hooks
  const { socket, isConnected, error: socketError } = useSocket();
  const {
    localStream,
    localStreamRef,
    audioEnabled,
    videoEnabled,
    toggleAudio,
    toggleVideo,
    error: mediaError,
    initMedia,
  } = useMediaDevices();
  const { remoteStreams, peerStates, peerConnections, initConnections } = useWebRTC(socket, localStream, localStreamRef);
  const { messages, sendMessage } = useChat(socket);

  // Handle socket connection error
  useEffect(() => {
    if (socketError === 'server-unavailable') {
      setRoomError('server-unavailable');
    }
  }, [socketError]);

  // Join room once socket is connected
  useEffect(() => {
    if (!socket || !isConnected || !name || joinedRef.current) return;

    socket.emit('room:join', { roomId, name }, async (response) => {
      if (response.success) {
        joinedRef.current = true;
        setJoined(true);

        dispatch({ type: 'JOIN_SUCCESS', payload: { participants: response.participants } });
        dispatch({ type: 'JOIN_START', payload: { roomId, username: name } });

        // Initialize media
        await initMedia();

        // Store participants for connection once media is ready
        if (response.participants && response.participants.length > 0) {
          pendingParticipants.current = response.participants;
        }
      } else if (response.error === 'room-full') {
        setRoomError('room-full');
      } else {
        setRoomError('server-unavailable');
      }
    });
  }, [socket, isConnected, name, roomId, dispatch, initMedia]);

  // Connect to existing peers once localStream is available
  useEffect(() => {
    if (localStream && pendingParticipants.current) {
      const participants = pendingParticipants.current;
      pendingParticipants.current = null;
      initConnections(participants);
    }
  }, [localStream, initConnections]);

  // Update participants in context when peerStates change
  useEffect(() => {
    if (!joined) return;
    const participantsArray = Array.from(peerStates.entries()).map(([socketId, state]) => ({
      socketId,
      ...state,
    }));
    // We don't dispatch on every change to avoid loops; context tracks participants separately
  }, [peerStates, joined]);

  // Handle toggle mic with media state broadcast
  const handleToggleMic = useCallback(() => {
    toggleAudio();
    if (socket) {
      // Send after state update
      setTimeout(() => {
        socket.emit('room:media-state', {
          audio: !audioEnabled,
          video: videoEnabled,
        });
      }, 50);
    }
  }, [toggleAudio, socket, audioEnabled, videoEnabled]);

  // Handle toggle camera with media state broadcast
  const handleToggleCamera = useCallback(async () => {
    await toggleVideo(peerConnections);
    if (socket) {
      setTimeout(() => {
        socket.emit('room:media-state', {
          audio: audioEnabled,
          video: !videoEnabled,
        });
      }, 50);
    }
  }, [toggleVideo, peerConnections, socket, audioEnabled, videoEnabled]);

  // Handle leave
  const handleLeave = useCallback(() => {
    if (socket) {
      socket.emit('room:leave');
    }
    // Stop all local tracks
    if (localStream) {
      localStream.getTracks().forEach((track) => track.stop());
    }
    // Close peer connections
    if (peerConnections?.current) {
      peerConnections.current.forEach((pc) => pc.close());
      peerConnections.current.clear();
    }
    dispatch({ type: 'LEAVE' });
    navigate('/', { replace: true });
  }, [socket, localStream, peerConnections, dispatch, navigate]);

  // Handle beforeunload
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (socket) {
        socket.emit('room:leave');
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      // Cleanup on unmount
      if (joinedRef.current && socket?.connected) {
        socket.emit('room:leave');
      }
    };
  }, [socket]);

  // Handle copy link
  const handleCopyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    } catch (err) {
      // Fallback
      const textArea = document.createElement('textarea');
      textArea.value = window.location.href;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
    }
  }, []);

  // Build participants array for ChatPanel
  const participantsArray = Array.from(peerStates.entries()).map(([socketId, state]) => ({
    socketId,
    ...state,
  }));

  // Add self to participants
  if (joined && name) {
    participantsArray.unshift({
      socketId: 'self',
      name: `${name} (вы)`,
      audio: audioEnabled,
      video: videoEnabled,
    });
  }

  // Don't render if no name (will redirect)
  if (!name) return null;

  // Error screens
  if (roomError) {
    return (
      <ErrorScreen
        type={roomError}
        onRetry={roomError === 'room-full' ? () => {
          setRoomError(null);
          joinedRef.current = false;
        } : undefined}
      />
    );
  }

  // Connecting state
  if (!joined) {
    return (
      <div className="lobby-page">
        <div className="lobby-card">
          <div className="connecting-spinner" />
          <p>Подключение к комнате...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="room-page">
      <div className="main-area">
        <VideoGrid remoteStreams={remoteStreams} peerStates={peerStates} />
        <SelfView
          localStream={localStream}
          audioEnabled={audioEnabled}
          videoEnabled={videoEnabled}
        />
      </div>
      <div className="control-bar-area">
        <ControlBar
          audioEnabled={audioEnabled}
          videoEnabled={videoEnabled}
          onToggleMic={handleToggleMic}
          onToggleCamera={handleToggleCamera}
          onLeave={handleLeave}
          onCopyLink={handleCopyLink}
        />
      </div>
      <ChatPanel
        messages={messages}
        participants={participantsArray}
        onSendMessage={sendMessage}
      />
      <div className={`copy-toast${linkCopied ? ' visible' : ''}`}>Ссылка скопирована</div>
      {mediaError && mediaError !== 'no-camera' && mediaError !== 'no-microphone' && (
        <div className="media-warning">
          {mediaError === 'permission-denied'
            ? 'Нет доступа к камере/микрофону. Разрешите доступ в настройках браузера.'
            : 'Камера и микрофон не найдены.'}
        </div>
      )}
      {mediaError === 'no-camera' && (
        <div className="media-info">Камера не найдена — используется только микрофон</div>
      )}
      {mediaError === 'no-microphone' && (
        <div className="media-info">Микрофон не найден — используется только камера</div>
      )}
    </div>
  );
}

export default RoomPage;
