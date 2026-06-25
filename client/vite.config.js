import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

const isLan = process.env.VITE_LAN === '1';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // Self-signed HTTPS for LAN mode — required for getUserMedia on non-localhost
    ...(isLan ? [basicSsl()] : []),
  ],
  server: {
    port: 5173,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3001',
        ws: true
      }
    }
  }
});
