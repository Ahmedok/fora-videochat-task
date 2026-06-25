import React from 'react';

export default function ParticipantList({ participants }) {
  return (
    <div className="participant-section">
      <h3>Участники ({participants.length})</h3>
      <div className="participant-list">
        {participants.map((p) => (
          <div key={p.socketId} className="participant-item">
            <span className="participant-name">{p.name}</span>
            <div className="participant-icons">
              {/* Mic icon */}
              <svg viewBox="0 0 24 24" className={p.audio ? '' : 'off'}>
                {p.audio ? (
                  <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1-9c0-.55.45-1 1-1s1 .45 1 1v6c0 .55-.45 1-1 1s-1-.45-1-1V5zm6 6c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
                ) : (
                  <path d="M19 11h-1.7c0 .7-.1 1.4-.3 2l1.3 1.3c.4-.9.6-2 .7-3.3zM14.98 11.17c0-.06.02-.11.02-.17V5c0-1.66-1.34-3-3-3S9 3.34 9 5v.17l5.98 5.99zM4.27 3L3 4.27l6.01 6.01V11c0 1.66 1.33 3 2.99 3 .22 0 .44-.03.65-.08l1.66 1.66c-.71.33-1.5.52-2.31.52-2.76 0-5.3-2.1-5.3-5.1H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c.91-.13 1.77-.45 2.55-.9l4.17 4.18L21 19.73 4.27 3z" />
                )}
              </svg>
              {/* Camera icon */}
              <svg viewBox="0 0 24 24" className={p.video ? '' : 'off'}>
                {p.video ? (
                  <path d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z" />
                ) : (
                  <path d="M21 6.5l-4 4V7c0-.55-.45-1-1-1H9.82L21 17.18V6.5zM3.27 2L2 3.27 4.73 6H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.21 0 .39-.08.55-.18L19.73 21 21 19.73 3.27 2z" />
                )}
              </svg>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
