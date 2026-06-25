import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import LobbyPage from './components/LobbyPage.jsx';
import RoomPage from './components/RoomPage.jsx';
import { RoomProvider } from './context/RoomContext.jsx';

function App() {
  return (
    <RoomProvider>
      <Router>
        <Routes>
          <Route path="/" element={<LobbyPage />} />
          <Route path="/room/:roomId" element={<RoomPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </RoomProvider>
  );
}

export default App;
