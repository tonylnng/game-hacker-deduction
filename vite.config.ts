import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// @ts-expect-error Pure ESM server helper shared between standalone container and Vite dev server
import { attachBackendHandlers } from './server/wsServer.mjs';

export default defineConfig({
  server: {
    port: 5173,
    host: true,
  },
  plugins: [
    react(),
    {
      name: 'hacker-deduct-inline-ws',
      configureServer(server) {
        if (server.httpServer) {
          attachBackendHandlers(server.httpServer, { wsPath: '/ws', apiPrefix: '/api' });
        }
      },
    },
  ],
});
