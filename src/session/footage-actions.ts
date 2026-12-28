import { getPreviewUrl, PREVIEW_FILES } from '#bridge';

import { listenToAll } from './listening-actions';

import type { Footage } from '#bridge';

import type { FootageActions, StoreTools } from './state';

/**
 * creates the actions that bring files in
 * @param tools what the actions work with
 * @returns actions of the store
 */
export function createFootageActions(tools: StoreTools): FootageActions {
  const { get, set, bridge, notify } = tools;

  return {
    chooseFootage: async () => {
      try {
        await get().importFiles(await bridge.chooseFootage());
      } catch (error) {
        notify(error);
      }
    },
    importFiles: async (paths) => {
      set({ importing: [...get().importing, ...paths] });

      // one after the other, so the files keep the order they were chosen in
      for (const path of paths) {
        await importFile(tools, path);
      }
    },
  };
}

/**
 * reads a file and adds it to the film
 * @param tools what the actions work with
 * @param path file on the disk
 */
async function importFile(tools: StoreTools, path: string): Promise<void> {
  const { get, set, bridge, notify } = tools;

  try {
    const source = await bridge.readFootage(path, get().history.film.rate);
    const { sources } = get().history.film;

    if (sources.every(({ key }) => key !== source.key)) {
      get().edit([{ type: 'addSource', source }]);
      void listenToAll(tools, [source]);
    }

    void prepareSource(tools, source);
  } catch (error) {
    notify(error);
  } finally {
    set({ importing: get().importing.filter((name) => name !== path) });
  }
}

/**
 * makes a source ready to be played and drawn
 * @param tools what the actions work with
 * @param source source of the film
 */
export async function prepareSource(
  tools: StoreTools,
  source: Footage,
): Promise<void> {
  const { get, set, bridge, notify } = tools;
  const { key, hasSound } = source;

  try {
    await bridge.preparePreview(source, get().history.film.rate);

    if (hasSound) {
      const response = await fetch(getPreviewUrl(key, PREVIEW_FILES.levels));
      const levels = new Uint8Array(await response.arrayBuffer());

      set({ levels: { ...get().levels, [key]: levels } });
    }

    set({ previews: { ...get().previews, [key]: 1 } });
  } catch (error) {
    notify(error);
  }
}
