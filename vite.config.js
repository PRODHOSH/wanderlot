import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';

// Test servers run side by side, so each gets its own storage and none opens a debugger port.
const { STATE_DIR } = process.env,
  options = STATE_DIR ? { persistState: { path: STATE_DIR }, inspectorPort: false } : {};

export default defineConfig({
  build: { target: 'es2022', chunkSizeWarningLimit: 6000 },
  plugins: [cloudflare(options)],
});
