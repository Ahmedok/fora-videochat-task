import React from 'react';

const ERROR_CONFIG = {
  'room-full': {
    title: 'Комната заполнена',
    description: 'В этой комнате достигнуто максимальное количество участников. Попробуйте позже.',
    icon: (
      <svg viewBox="0 0 24 24">
        <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z" />
      </svg>
    ),
  },
  'server-unavailable': {
    title: 'Сервер недоступен',
    description: 'Не удалось подключиться к серверу. Проверьте подключение к интернету.',
    icon: (
      <svg viewBox="0 0 24 24">
        <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4c-1.48 0-2.85.43-4.01 1.17l1.46 1.46C10.21 6.23 11.08 6 12 6c3.04 0 5.5 2.46 5.5 5.5v.5H19c1.66 0 3 1.34 3 3 0 1.13-.64 2.11-1.56 2.62l1.45 1.45C23.16 18.16 24 16.68 24 15c0-2.64-2.05-4.78-4.65-4.96zM3 5.27l2.75 2.74C2.56 8.15 0 10.77 0 14c0 3.31 2.69 6 6 6h11.73l2 2 1.27-1.27L4.27 4 3 5.27zM7.73 10l8 8H6c-2.21 0-4-1.79-4-4s1.79-4 4-4h1.73z" />
      </svg>
    ),
  },
  'no-webrtc': {
    title: 'WebRTC не поддерживается',
    description: 'Ваш браузер не поддерживает WebRTC. Попробуйте использовать Chrome, Firefox или Edge.',
    icon: (
      <svg viewBox="0 0 24 24">
        <path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z" />
      </svg>
    ),
  },
};

export default function ErrorScreen({ type, onRetry }) {
  const config = ERROR_CONFIG[type] || ERROR_CONFIG['server-unavailable'];

  return (
    <div className="error-screen">
      <div className="error-icon">{config.icon}</div>
      <h2>{config.title}</h2>
      <p>{config.description}</p>
      {onRetry && (
        <button onClick={onRetry}>Попробовать снова</button>
      )}
    </div>
  );
}
