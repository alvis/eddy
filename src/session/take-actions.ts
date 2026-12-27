import { LEVEL_MAX } from '#bridge';
import { applyEdits, findSilences, findSpeech } from '#film';

import { prepareSource } from './footage-actions';

import type { Footage } from '#bridge';
import type { Edit } from '#film';

import type { SavedTake, StoreTools, TakeActions } from './state';

/**
 * creates the actions that bring recordings into the film
 * @param tools what the actions work with
 * @returns actions of the store
 */
export function createTakeActions(tools: StoreTools): TakeActions {
  const { get, bridge } = tools;

  const read = async (path: string): Promise<Footage> => {
    const footage = await bridge.readFootage(path, get().history.film.rate);

    await prepareSource(tools, footage);

    return footage;
  };

  return {
    saveTake: async ({ path, screen, line }) => {
      const [footage, screenFootage] = await Promise.all([
        read(path),
        screen === undefined ? undefined : read(screen),
      ]);
      const levels = get().levels[footage.key] ?? new Uint8Array();
      const { film } = get().history;
      const range = findSpeech(footage, findSilences(levels), film.rate);
      const sources: Edit[] = [screenFootage, footage]
        .filter((added) => added !== undefined)
        .map((added) => ({ type: 'addSource', source: added }));
      const ids = applyEdits(film, sources)
        .sources.slice(film.sources.length)
        .map(({ id }) => id);
      const source = ids.at(-1)!;
      const edits: Edit[] = [
        ...sources,
        ...(line === undefined
          ? []
          : [
              {
                type: 'addTake' as const,
                take: {
                  line,
                  source,
                  ...range,
                  // both files begin with the same sound, so they start together
                  screen: screenFootage && { source: ids[0]!, shift: 0 },
                },
              },
            ]),
      ];

      get().edit(edits);

      return {
        source,
        take:
          line === undefined ? undefined : get().history.film.takes.at(-1)!.id,
        ...range,
        peak: levels.reduce((a, b) => Math.max(a, b), 0) / LEVEL_MAX,
      };
    },
    keepTake: (saved) => {
      get().edit(getKeepEdits(saved));
    },
  };
}

/**
 * finds the edits that show a recording in the film
 * @param saved recording to show
 * @returns edits, which can also be tried without making them
 */
export function getKeepEdits(saved: SavedTake): Edit[] {
  const { take, source, in: start, out } = saved;

  return [
    take === undefined
      ? { type: 'addClips', clips: [{ source, in: start, out }] }
      : { type: 'chooseTake', take },
  ];
}
