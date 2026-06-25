import React from 'react';
import VideoTile from './VideoTile';

export default function VideoGrid({ remoteStreams, peerStates }) {
  const entries = Array.from(remoteStreams.entries());
  const count = Math.min(entries.length, 4);

  const gridClass = count <= 1 ? 'grid-1'
    : count === 2 ? 'grid-2'
    : count === 3 ? 'grid-3'
    : 'grid-4';

  return (
    <div className={`video-grid ${gridClass}`}>
      {entries.map(([socketId, stream]) => {
        const state = peerStates.get(socketId) || {};
        return (
          <VideoTile
            key={socketId}
            stream={stream}
            name={state.name || 'Участник'}
            audioEnabled={state.audio !== false}
            videoEnabled={state.video !== false}
          />
        );
      })}
    </div>
  );
}
