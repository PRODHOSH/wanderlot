import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';

// Test servers run side by side, so each gets its own storage and none opens a debugger port.
const { STATE_DIR } = process.env,
  options = STATE_DIR ? { persistState: { path: STATE_DIR }, inspectorPort: false } : {};

export default defineConfig({
  build: { target: 'es2022', chunkSizeWarningLimit: 800 },
  environments: {
    client: {
      build: {
        rolldownOptions: {
          output: {
            // The 3D engine hardly ever changes, so browsers can keep it when the game itself is updated
            codeSplitting: {
              groups: [
                { name: 'three', test: /node_modules\/three/ },
                { name: 'gsap', test: /node_modules\/gsap/ },
              ],
            },
          },
        },
      },
    },
  },
  plugins: [cloudflare(options)],
});
