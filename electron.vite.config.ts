import { resolve } from 'node:path';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'electron-vite';

import type { Plugin } from 'vite';

/**
 * lets the development server reload the window, which the built app forbids
 * @returns plugin that only runs while developing
 */
const allowReload = (): Plugin => ({
  name: 'eddy:allow-reload',
  apply: 'serve',
  transformIndexHtml: (html) =>
    html
      .replace("script-src 'self'", "script-src 'self' 'unsafe-inline'")
      .replace("connect-src 'self'", "connect-src 'self' ws:"),
});

export default defineConfig({
  main: {
    build: { rollupOptions: { input: 'src/desktop/main.ts' } },
  },
  preload: {
    build: {
      rollupOptions: {
        input: 'src/desktop/preload.ts',
        // a preload script in the sandbox has to be CommonJS
        output: { format: 'cjs', entryFileNames: '[name].cjs' },
      },
    },
  },
  renderer: {
    root: 'src/app',
    plugins: [react(), tailwindcss(), allowReload()],
    build: {
      rollupOptions: { input: resolve('src/app/index.html') },
      // the window loads files only, never data from an address
      assetsInlineLimit: 0,
    },
  },
});
