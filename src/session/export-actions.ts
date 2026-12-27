import { getReason } from './reasons';

import type { ExportActions, StoreTools } from './state';

/**
 * creates the actions that write the finished film
 * @param tools what the actions work with
 * @returns actions of the store
 */
export function createExportActions(tools: StoreTools): ExportActions {
  const { get, set, bridge } = tools;

  return {
    exportFilm: async () => {
      const stop = bridge.subscribe('exportProgress', ({ share }) => {
        // news may still arrive after the person stopped it
        if (get().exporting) {
          set({ exporting: { status: 'running', share } });
        }
      });

      set({ isPlaying: false, exporting: { status: 'running', share: 0 } });

      try {
        const path = await bridge.exportFilm(get().id, get().history.film);

        set({ exporting: { status: 'done', path } });
      } catch (error) {
        if (get().exporting) {
          set({ exporting: { status: 'failed', reason: getReason(error) } });
        }
      } finally {
        stop();
      }
    },
    cancelExport: async () => {
      set({ exporting: undefined });
      await bridge.cancelExport();
    },
    closeExport: () => {
      set({ exporting: undefined });
    },
  };
}
