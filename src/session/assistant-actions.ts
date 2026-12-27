import { answerQuestion, endEarly, getPermission, startTalk } from '#assistant';

import { createBench } from './bench';
import { getReason } from './reasons';
import { describeSituation } from './topic';

import type { ThinkingDesk } from '#assistant';
import type { Film } from '#film';

import type { AssistantActions, StoreTools } from './state';

/**
 * creates the actions of the conversation with Eddy
 * @param tools what the actions work with
 * @returns actions of the store
 */
export function createAssistantActions(tools: StoreTools): AssistantActions {
  const { get, set, bridge, notify, keepTalk } = tools;
  let running = new AbortController();
  /** film as Eddy left it after its last answer */
  let known: Film | undefined;

  return {
    ask: async (text, topic) => {
      if (get().thought !== undefined) {
        return;
      }

      running = new AbortController();
      set({ thought: '' });

      const { signal } = running;
      const desk = createDesk(tools, signal);
      const hasChanged = known !== get().history.film;
      const situation = describeSituation(get(), { topic, hasChanged });

      try {
        await answerQuestion(desk, { text, about: topic?.label, situation });
      } catch (error) {
        const reason = signal.aborted ? 'Stopped.' : getReason(error);

        endEarly(desk, reason, get().thought);
      } finally {
        known = get().history.film;
        set({ thought: undefined });
      }
    },
    stopThinking: async () => {
      running.abort();
      await bridge.cancelThink();
    },
    startNewTalk: async () => {
      await get().stopThinking();
      keepTalk(startTalk());
    },
    setPermission: async (tool, permission) => {
      const { preferences } = get();
      const changed = {
        ...preferences,
        tools: { ...preferences.tools, [tool]: permission },
      };

      set({ preferences: changed });

      try {
        await bridge.savePreferences(changed);
      } catch (error) {
        notify(error);
      }
    },
    setAssistantOpen: (isAssistantOpen) => {
      set({ isAssistantOpen });
    },
  };
}

/**
 * gives Eddy the open film to work with
 * @param tools what the actions work with
 * @param signal tells when the person presses Stop
 * @returns desk that always holds the film as it is
 */
function createDesk(tools: StoreTools, signal: AbortSignal): ThinkingDesk {
  const { get, set, bridge, keepTalk } = tools;

  return {
    signal,
    getTalk: () => get().talk,
    setTalk: keepTalk,
    getBench: () => createBench(get(), signal),
    getPermission: (tool) => getPermission(get().preferences, tool),
    edit: (edits, label) => {
      get().edit(edits, { author: 'eddy', label });
    },
    think: async (request) => {
      const thought = await bridge.think(request);

      // from now on the conversation holds what was written
      set({ thought: '' });

      return thought;
    },
  };
}
