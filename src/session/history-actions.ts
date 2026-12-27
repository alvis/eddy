import { addNews, changeSuggestion } from '#assistant';
import { applyEdits, describeEdit, recordStep, redo, undo } from '#film';

import { getLayout } from './layouts';

import type { Suggestion } from '#assistant';
import type { Film, History, Step } from '#film';

import type { HistoryActions, Selection, StoreTools } from './state';

/**
 * creates the actions that change the film and save it
 * @param tools what the actions work with
 * @returns actions of the store
 */
export function createHistoryActions(tools: StoreTools): HistoryActions {
  const { get, set, bridge, notify } = tools;
  let saving = Promise.resolve();

  const change = (history: History): void => {
    const { film } = history;
    const { id, frame, selection, preview } = get();

    if (film === get().history.film) {
      return;
    }

    set({
      history,
      frame: Math.min(frame, getLayout(film).frames),
      selection: findSelected(film, selection),
      // a suggestion was planned for the film as it was
      ...(preview !== undefined && { preview: undefined, draft: undefined }),
    });
    // one after the other, so an old film never replaces a newer one
    saving = saving.then(async () => bridge.saveFilm(id, film)).catch(notify);
  };

  return {
    edit: (edits, step) => {
      const { history } = get();
      const last = edits.at(-1);

      if (last) {
        change(
          recordStep(history, applyEdits(history.film, edits), {
            // an edit may be about something that the edits before it add
            label: step?.label ?? describeEdit(history.film, last),
            author: step?.author ?? 'you',
            suggestion: step?.suggestion,
          }),
        );
      }
    },
    tryEdits: (edits) => {
      set({ draft: { film: applyEdits(get().history.film, edits), edits } });
    },
    finishDraft: (isKept) => {
      const { draft, edit } = get();

      set({ draft: undefined });
      edit(isKept && draft ? draft.edits : []);
    },
    undo: () => {
      const step = get().history.done.at(-1);

      change(undo(get().history));
      tellEddy(tools, step, { news: 'took back', state: 'waiting' });
    },
    redo: () => {
      const step = get().history.undone.at(-1);

      change(redo(get().history));
      tellEddy(tools, step, { news: 'made again', state: 'accepted' });
    },
  };
}

/**
 * lets Eddy know that one of its changes was taken back or made again
 * @param tools what the actions work with
 * @param step step of the history
 * @param change what happened to it
 * @param change.news what the person did, in the middle of a sentence
 * @param change.state state of the suggestion the step comes from
 */
function tellEddy(
  tools: StoreTools,
  step: Step | undefined,
  change: { news: string; state: Suggestion['state'] },
): void {
  const { get, keepTalk } = tools;
  const { news, state } = change;

  if (step?.author !== 'eddy') {
    return;
  }

  const { suggestion, label } = step;
  const { talk } = get();

  keepTalk(
    addNews(
      suggestion ? changeSuggestion(talk, suggestion, { state }) : talk,
      `The person ${news} “${label}”.`,
    ),
  );
}

/**
 * drops a selection whose thing is gone
 * @param film film after a change
 * @param selection selection before it
 * @returns the selection when its thing is still there
 */
function findSelected(
  film: Film,
  selection?: Selection,
): Selection | undefined {
  const lists = {
    clip: film.clips,
    join: film.clips,
    piece: film.pieces,
    track: film.tracks,
    zoom: film.zooms,
  };

  return selection &&
    lists[selection.kind].some(({ id }) => id === selection.id)
    ? selection
    : undefined;
}
