import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { validateName } from '../utils/validation.js';
import { MAX_NAME_LENGTH } from '../utils/constants.js';

function LobbyPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const joinRoomId = searchParams.get('join');

  const [name, setName] = useState('');
  const [error, setError] = useState('');

  // Check WebRTC support
  const webrtcSupported = !!(
    window.RTCPeerConnection &&
    navigator.mediaDevices &&
    navigator.mediaDevices.getUserMedia
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();

    if (!trimmed) {
      setError('Введите имя');
      return;
    }

    if (!validateName(trimmed)) {
      setError('Имя содержит недопустимые символы');
      return;
    }

    setError('');

    if (joinRoomId) {
      // Join existing room
      navigate(`/room/${joinRoomId}`, { state: { name: trimmed } });
    } else {
      // Create new room with UUID
      const roomId = crypto.randomUUID();
      navigate(`/room/${roomId}`, { state: { name: trimmed } });
    }
  };

  if (!webrtcSupported) {
    return (
      <div className="lobby-page">
        <div className="lobby-card">
          <div className="lobby-logo">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#e94560" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M23 7l-7 5 7 5V7z" />
              <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
              <line x1="1" y1="1" x2="23" y2="23" />
            </svg>
          </div>
          <h1>Fora Видеочат</h1>
          <div className="error-banner">
            Ваш браузер не поддерживает WebRTC. Используйте Chrome, Firefox или Edge последней версии.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="lobby-page">
      <div className="lobby-card">
        <div className="lobby-logo">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#e94560" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M23 7l-7 5 7 5V7z" />
            <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
          </svg>
        </div>
        <h1>Fora Видеочат</h1>
        <p className="lobby-subtitle">
          {joinRoomId
            ? 'Введите имя, чтобы присоединиться к комнате'
            : 'Групповой видеозвонок до 4 участников'}
        </p>

        <form onSubmit={handleSubmit} className="lobby-form">
          <div className="input-group">
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ваше имя"
              maxLength={MAX_NAME_LENGTH}
              autoFocus
              className={error ? 'input-error' : ''}
            />
            {error && <span className="error-text">{error}</span>}
          </div>

          <button type="submit" className="btn-primary">
            {joinRoomId ? 'Войти в комнату' : 'Создать комнату'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default LobbyPage;
