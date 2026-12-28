import { prepareSource } from './footage-actions';
import { openTranscript } from './listening-actions';

import type { StudioEvents } from '#bridge';

import type { ConnectionActions, StoreTools } from './state';

/** largest share that is shown while files are still being written */
const ALMOST_DONE = 0.99;

type Listeners = {
  [Name in keyof StudioEvents]?: (event: StudioEvents[Name]) => void;
};

/**
 * creates the action that brings an open film to life
 * @param tools what the actions work with
 * @returns actions of the store
 */
export function createConnectionActions(tools: StoreTools): ConnectionActions {
  const { get, bridge } = tools;

  return {
    connect: () => {
      for (const source of get().history.film.sources) {
        void prepareSource(tools, source);
        void openTranscript(tools, source);
      }

      void openDesk(tools);

      const listeners = createListeners(tools);
      const names = Object.keys(listeners) as Array<keyof StudioEvents>;
      const stops = names.map((name) =>
        bridge.subscribe(name, listeners[name] as (event: unknown) => void),
      );

      return () => {
        stops.forEach((stop) => {
          stop();
        });
      };
    },
  };
}

/**
 * finds everything that was saved about the film and the person
 * @param tools what the actions work with
 */
async function openDesk(tools: StoreTools): Promise<void> {
  const { get, set, bridge, notify } = tools;

  try {
    const [accounts, spending, preferences, talk] = await Promise.all([
      bridge.listAccounts(),
      bridge.readSpending(),
      bridge.readPreferences(),
      bridge.openTalk(get().id),
    ]);

    set({ accounts, spending, preferences, ...(talk && { talk }) });
  } catch (error) {
    notify(error);
  }
}

/**
 * decides what each piece of news changes
 * @param tools what the actions work with
 * @returns listeners by the name of the news
 */
function createListeners(tools: StoreTools): Listeners {
  const { get, set } = tools;

  return {
    previewProgress: ({ key, share }) => {
      const { previews } = get();

      // the files can only be used after the last piece of news
      if (previews[key] !== 1) {
        set({ previews: { ...previews, [key]: Math.min(share, ALMOST_DONE) } });
      }
    },
    transcribeProgress: ({ key, share }) => {
      const { listening } = get();

      // news may still arrive after the person stopped it
      if (Object.hasOwn(listening, key)) {
        set({ listening: { ...listening, [key]: share } });
      }
    },
    wordModelProgress: ({ share }) => {
      set({ wordModel: share < 1 ? share : undefined });
    },
    spending: (spending) => {
      set({ spending });
    },
    thoughtText: ({ text }) => {
      const { thought } = get();

      if (thought !== undefined) {
        set({ thought: thought + text });
      }
    },
  };
}
