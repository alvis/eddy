import { createStore } from 'zustand/vanilla';

import { startHistory } from '#film';

import { createArrangeActions } from './arrange-actions';
import { createExportActions } from './export-actions';
import { createFootageActions } from './footage-actions';
import { createHistoryActions } from './history-actions';
import { getReason } from './reasons';
import { createTakeActions } from './take-actions';
import { createViewActions } from './view-actions';

import type { OpenedFilm, StudioBridge } from '#bridge';

import type { SessionStore, StoreTools } from './state';

/** pixels for one second when a film is opened */
const DEFAULT_SCALE = 24;

/**
 * creates the store of an open film
 * @param opened film with its folder
 * @param bridge calls to the desktop side
 * @returns store with everything the window shows and does
 */
export function createSessionStore(
  opened: OpenedFilm,
  bridge: StudioBridge,
): SessionStore {
  return createStore((set, get, { subscribe }) => {
    const tools: StoreTools = {
      set,
      get,
      subscribe,
      bridge,
      notify: (reason) => {
        set({ notice: getReason(reason) });
      },
    };

    return {
      bridge,
      id: opened.id,
      history: startHistory(opened.film),
      workspace: 'edit',
      frame: 0,
      isPlaying: false,
      scale: DEFAULT_SCALE,
      previews: {},
      levels: {},
      importing: [],
      ...createHistoryActions(tools),
      ...createViewActions(tools),
      ...createFootageActions(tools),
      ...createTakeActions(tools),
      ...createArrangeActions(tools),
      ...createExportActions(tools),
    };
  });
}
