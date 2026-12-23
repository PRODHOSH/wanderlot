import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist', '.wrangler'] },
  js.configs.recommended,
  { files: ['src/**'], languageOptions: { globals: globals.browser } },
  { files: ['game/**'], languageOptions: { globals: { console: false } } },
  {
    files: ['worker/**'],
    languageOptions: {
      globals: { ...globals.worker, WebSocketPair: false, WebSocketRequestResponsePair: false },
    },
  },
  {
    files: ['test/**', 'tools/**', '*.js'],
    languageOptions: { globals: { ...globals.node, ...globals.browser, __wl: false } },
  },
];
