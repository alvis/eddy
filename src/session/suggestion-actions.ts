import { addNews, changeSuggestion, planSuggestion } from '#assistant';
import { toFrames } from '#film';

import { createBench, getPlans } from './bench';

import type { Suggestion } from '#assistant';

import type { StoreTools, SuggestionActions } from './state';

/** seconds of the film that are played before and after a suggested change */
const PREVIEW = { before: 2, after: 4 };

/**
 * creates the actions that decide about what Eddy suggests
 * @param tools what the actions work with
 * @returns actions of the store
 */
export function createSuggestionActions(tools: StoreTools): SuggestionActions {
  const { get, set, notify } = tools;

  return {
    ...createDecisions(tools),
    openSuggestion: (id) => {
      const plan = getPlans(get()).find(
        ({ suggestion }) => suggestion.id === id,
      )?.plan;

      set({ suggestion: id, isAssistantOpen: true });

      if (plan) {
        get().seek(plan.frame);
      }
    },
    playSuggestion: async (id) => {
      const isShown = get().preview === id;

      endPreview(tools);

      // the same button stops it
      if (isShown) {
        return;
      }

      try {
        const { edits, frame } = planSuggestion(
          createBench(get()),
          findSuggestion(tools, id),
        );
        const { rate } = get().history.film;

        get().tryEdits(edits);
        set({ preview: id });
        await get().playSpan({
          start: frame - toFrames(PREVIEW.before, rate),
          end: frame + toFrames(PREVIEW.after, rate),
        });

        // another one may be shown by now
        if (get().preview === id) {
          endPreview(tools);
        }
      } catch (error) {
        notify(error);
      }
    },
  };
}

/**
 * creates the actions that end the wait of a suggestion, or begin it again
 * @param tools what the actions work with
 * @returns part of the actions
 */
function createDecisions(
  tools: StoreTools,
): Pick<
  SuggestionActions,
  'acceptSuggestion' | 'declineSuggestion' | 'reopenSuggestion'
> {
  const { get, notify } = tools;

  return {
    acceptSuggestion: (id) => {
      endPreview(tools);

      const suggestion = findSuggestion(tools, id);

      try {
        const plan = planSuggestion(createBench(get()), suggestion);

        get().edit(plan.edits, {
          author: 'eddy',
          label: plan.title,
          suggestion: id,
        });
        get().seek(plan.frame);
        settle(tools, suggestion, { state: 'accepted', news: 'accepted' });
      } catch (error) {
        notify(error);
      }
    },
    declineSuggestion: (id) => {
      endPreview(tools);
      settle(tools, findSuggestion(tools, id), {
        state: 'declined',
        news: 'declined',
      });
    },
    reopenSuggestion: (id) => {
      settle(tools, findSuggestion(tools, id), {
        state: 'waiting',
        news: 'wants to think again about',
      });
    },
  };
}

/**
 * finds a suggestion in the conversation
 * @param tools what the actions work with
 * @param id suggestion to find
 * @returns suggestion as it is now
 */
function findSuggestion(tools: StoreTools, id: string): Suggestion {
  return tools
    .get()
    .talk.entries.flatMap(({ suggestions }) => suggestions)
    .find((candidate) => candidate.id === id)!;
}

/**
 * notes what the person decided
 * @param tools what the actions work with
 * @param suggestion suggestion it is about
 * @param decision what they decided
 * @param decision.state state of the suggestion from now on
 * @param decision.news what the person did, in the middle of a sentence
 */
function settle(
  tools: StoreTools,
  suggestion: Suggestion,
  { state, news }: { state: Suggestion['state']; news: string },
): void {
  const { get, keepTalk } = tools;
  const { id, title } = suggestion;

  keepTalk(
    addNews(
      changeSuggestion(get().talk, id, { state }),
      `The person ${news} “${title}”.`,
    ),
  );
}

/**
 * shows the film itself again instead of a suggestion
 * @param tools what the actions work with
 */
function endPreview(tools: StoreTools): void {
  const { get, set } = tools;

  if (get().preview === undefined) {
    return;
  }

  set({ preview: undefined, isPlaying: false });
  get().finishDraft(false);
  // the film may be shorter than it was with the suggestion
  get().seek(get().frame);
}
