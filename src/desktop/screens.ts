/* v8 ignore file -- wires screens to Electron, tested by running the app */
import { BrowserWindow, desktopCapturer, session } from 'electron';

import type { StudioApi } from '#bridge';

/**
 * lets the window record the screen that the person chose
 * @returns calls that list and choose screens
 */
export function captureScreens(): Pick<
  StudioApi,
  'chooseScreen' | 'listScreens'
> {
  let chosen: string | undefined;

  const findSources = async (): Promise<Electron.DesktopCapturerSource[]> => {
    const own = new Set(
      BrowserWindow.getAllWindows().map((window) => window.getMediaSourceId()),
    );
    const sources = await desktopCapturer.getSources({
      types: ['screen', 'window'],
      // pictures of all windows take time, and only the names are shown
      thumbnailSize: { width: 0, height: 0 },
    });

    return sources.filter(({ id }) => !own.has(id));
  };

  session.defaultSession.setDisplayMediaRequestHandler((_, answer) => {
    void findSources().then((sources) => {
      const video = sources.find(({ id }) => id === chosen);

      answer(video ? { video } : {});
    });
  });

  return {
    listScreens: async () => {
      const sources = await findSources();

      return sources.map(({ id, name }) => ({ id, name }));
    },
    chooseScreen: async (id) => {
      chosen = id;
    },
  };
}
