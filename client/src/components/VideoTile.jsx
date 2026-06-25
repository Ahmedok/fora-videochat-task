import React, { useRef, useEffect } from 'react';

export default function VideoTile({ stream, name, audioEnabled, videoEnabled }) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  return (
    <div className="video-tile">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className={videoEnabled ? '' : 'hidden'}
      />

      {!videoEnabled && (
        <div className="placeholder">
          <svg viewBox="0 0 24 24" fill="#888">
            <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z" />
          </svg>
          <span className="placeholder-name">{name}</span>
        </div>
      )}

      {!audioEnabled && (
        <div className="muted-icon" title="Микрофон выключен">
          <svg viewBox="0 0 24 24">
            <path d="M19 11h-1.7c0 .7-.1 1.4-.3 2l1.3 1.3c.4-.9.6-2 .7-3.3zM14.98 11.17c0-.06.02-.11.02-.17V5c0-1.66-1.34-3-3-3S9 3.34 9 5v.17l5.98 5.99zM4.27 3L3 4.27l6.01 6.01V11c0 1.66 1.33 3 2.99 3 .22 0 .44-.03.65-.08l1.66 1.66c-.71.33-1.5.52-2.31.52-2.76 0-5.3-2.1-5.3-5.1H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c.91-.13 1.77-.45 2.55-.9l4.17 4.18L21 19.73 4.27 3z" />
          </svg>
        </div>
      )}

      <div className="name-overlay">
        <span>{name}</span>
      </div>
    </div>
  );
}
