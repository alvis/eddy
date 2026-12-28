import { getLayout } from './layouts';
import { selectFilm } from './state';

import type { StoreTools, ViewActions } from './state';

/** smallest and largest number of pixels for one second */
export const SCALE_LIMITS = { min: 1, max: 240 };

/**
 * creates the actions that change how the window looks at the film
 * @param tools what the actions work with
 * @returns actions of the store
 */
export function createViewActions(tools: StoreTools): ViewActions {
  const { get, set, subscribe, notify } = tools;
  const countFrames = (): number => getLayout(selectFilm(get())).frames;

  return {
    openWorkspace: (workspace, line) => {
      // what plays belongs to the screen that is left
      set({ workspace, line: line ?? get().line, isPlaying: false });
    },
    seek: (frame) => {
      set({ frame: Math.max(0, Math.min(Math.round(frame), countFrames())) });
    },
    setPlaying: (isPlaying) => {
      const { frame } = get();
      const frames = countFrames();

      set({
        isPlaying: isPlaying && frames > 0,
        stopAt: undefined,
        // starts over at the end of the film
        frame: isPlaying && frame >= frames ? 0 : frame,
      });
    },
    playSpan: async ({ start, end }) => {
      get().seek(start);

      const { frame } = get();

      if (end <= frame) {
        return;
      }

      set({ isPlaying: true, stopAt: end });
      await new Promise<void>((resolve) => {
        const stop = subscribe(({ isPlaying }) => {
          if (isPlaying) {
            return;
          }

          stop();
          resolve();
        });
      });
    },
    select: (selection) => {
      set({ selection });
    },
    setScale: (scale) => {
      const { min, max } = SCALE_LIMITS;

      set({ scale: Math.max(min, Math.min(scale, max)) });
    },
    notify,
    mark: (marking) => {
      set({ marking });
    },
    dismissNotice: () => {
      set({ notice: undefined });
    },
  };
}
