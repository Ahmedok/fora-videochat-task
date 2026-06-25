import React from 'react';
import { useParams } from 'react-router-dom';

function RoomPage() {
  const { roomId } = useParams();

  return (
    <div className="room-container" style={{ padding: '2rem' }}>
      <h1>Room Page</h1>
      <p>Active Room ID: <code>{roomId}</code></p>
    </div>
  );
}

export default RoomPage;
