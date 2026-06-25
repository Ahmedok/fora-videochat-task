import express from 'express';
  import { createServer } from 'http';
  import { Server } from 'socket.io';
  import path from 'path';
  import { fileURLToPath } from 'url';
  import { RoomManager } from './RoomManager.js';
  import { registerSocketHandlers } from './socketHandlers.js';

  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);

  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST']
    }
  });

  const PORT = process.env.PORT || 3001;

  // Statically serve client/dist
  const distPath = path.resolve(__dirname, '../../client/dist');
  app.use(express.static(distPath));

  // SPA fallback for room routes etc.
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'), (err) => {
      if (err) {
        // If index.html doesn't exist (e.g. in dev when client is not built), serve a fallback message
        res.status(200).send('Fora Videochat Server is running. Client is not built yet.');
      }
    });
  });

  const roomManager = new RoomManager();

  io.on('connection', (socket) => {
    console.log(`User connected: ${socket.id}`);
    registerSocketHandlers(io, socket, roomManager);
  });

  // Only listen if not imported (for supertest compatibility if needed)
  if (process.env.NODE_ENV !== 'test') {
    const HOST = process.env.HOST || 'localhost';
    httpServer.listen(PORT, HOST, () => {
      console.log(`Server listening on http://${HOST}:${PORT}`);
    });
  }

  export { app, httpServer, io };
