/* v8 ignore file -- starts the window, tested by running the app */
import { StrictMode } from 'react';

import { createRoot } from 'react-dom/client';

import { App } from './App';

import type { StudioBridge } from '#bridge';

import './styles.css';

declare global {
  interface Window {
    /** calls to the desktop side, set by the preload script */
    eddy: StudioBridge;
  }
}

createRoot(document.querySelector('#root')!).render(
  <StrictMode>
    <App bridge={globalThis.eddy} />
  </StrictMode>,
);
