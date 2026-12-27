import { createStore } from 'zustand/vanilla';

import { startTalk } from '#assistant';
import { startHistory } from '#film';

import { createAccountActions } from './account-actions';
import { createArrangeActions } from './arrange-actions';
import { createAssistantActions } from './assistant-actions';
import { createConnectionActions } from './connection-actions';
import { createExportActions } from './export-actions';
import { createFootageActions } from './footage-actions';
import { createHistoryActions } from './history-actions';
import { createListeningActions } from './listening-actions';
import { getReason } from './reasons';
import { createSuggestionActions } from './suggestion-actions';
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
    let saving = Promise.resolve();

    const tools: StoreTools = {
      set,
      get,
      subscribe,
      bridge,
      notify: (reason) => {
        set({ notice: getReason(reason) });
      },
      keepTalk: (talk) => {
        set({ talk });
        // one after the other, so an old conversation never replaces a newer one
        saving = saving
          .then(async () => bridge.saveTalk(opened.id, talk))
          .catch(tools.notify);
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
      transcripts: {},
      listening: {},
      accounts: [],
      talk: startTalk(),
      preferences: { tools: {} },
      isAssistantOpen: true,
      ...createConnectionActions(tools),
      ...createListeningActions(tools),
      ...createAccountActions(tools),
      ...createAssistantActions(tools),
      ...createSuggestionActions(tools),
      ...createHistoryActions(tools),
      ...createViewActions(tools),
      ...createFootageActions(tools),
      ...createTakeActions(tools),
      ...createArrangeActions(tools),
      ...createExportActions(tools),
    };
  });
}
