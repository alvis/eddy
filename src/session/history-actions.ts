import { applyEdits, describeEdit, recordStep, redo, undo } from '#film';

import { getLayout } from './layouts';

import type { Film, History } from '#film';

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
    const { id, frame, selection } = get();

    if (film === get().history.film) {
      return;
    }

    set({
      history,
      frame: Math.min(frame, getLayout(film).frames),
      selection: findSelected(film, selection),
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
      change(undo(get().history));
    },
    redo: () => {
      change(redo(get().history));
    },
  };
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
