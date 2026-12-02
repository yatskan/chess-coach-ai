import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import {localCoachPlugin} from './server/localCoach';
import {chessComArchivePlugin} from './server/chessComArchive';

export default defineConfig({
  plugins: [react(),localCoachPlugin(),chessComArchivePlugin()],
  server: { host: '127.0.0.1', port: 5186, strictPort: true },
  preview: { host: '127.0.0.1', port: 5187, strictPort: true },
});
