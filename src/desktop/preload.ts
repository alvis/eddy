/* v8 ignore file -- runs only inside Electron, tested by running the app */
import { contextBridge, ipcRenderer, webUtils } from 'electron';

import { CALL_NAMES, getChannel } from '#bridge';

import type { StudioApi, StudioBridge } from '#bridge';

const calls = Object.fromEntries(
  CALL_NAMES.map((name) => [
    name,
    async (...args: unknown[]) =>
      ipcRenderer.invoke(getChannel(name), ...args) as Promise<unknown>,
  ]),
) as Record<keyof StudioApi, unknown> as StudioApi;

const bridge: StudioBridge = {
  ...calls,
  getDroppedPath: (file) => webUtils.getPathForFile(file),
  subscribe: (name, listener) => {
    const channel = getChannel(name);
    const forward = (
      _: unknown,
      event: Parameters<typeof listener>[0],
    ): void => {
      listener(event);
    };

    ipcRenderer.on(channel, forward);

    return () => {
      ipcRenderer.off(channel, forward);
    };
  },
};

contextBridge.exposeInMainWorld('eddy', bridge);
