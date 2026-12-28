import { findClipAt } from '#film';

import { getLayout } from './layouts';
import { selectFilm } from './state';

import type { Edit } from '#film';

import type { EditingStore, Selection } from './state';

/** edit that removes each kind of thing */
const REMOVALS: Record<Selection['kind'], (id: string) => Edit> = {
  clip: (clip) => ({ type: 'removeClip', clip }),
  join: (clip) => ({ type: 'setJoin', clip }),
  piece: (piece) => ({ type: 'removePiece', piece }),
  track: (track) => ({ type: 'removeTrack', track }),
  zoom: (zoom) => ({ type: 'removeZoom', zoom }),
};

/**
 * cuts the clip under the playhead in two
 * @param store store of the open film
 */
export function splitAtPlayhead(store: EditingStore): void {
  const { frame, history, edit } = store.getState();
  const placed = findClipAt(getLayout(history.film), frame);

  if (!placed) {
    return;
  }

  edit([
    {
      type: 'splitClip',
      clip: placed.clip.id,
      at: placed.clip.in + frame - placed.start,
    },
  ]);
}

/**
 * removes what is selected
 * @param store store of the open film
 */
export function removeSelection(store: EditingStore): void {
  const { selection, edit } = store.getState();

  if (selection) {
    edit([REMOVALS[selection.kind](selection.id)]);
  }
}

/**
 * moves the playhead to the next or the previous cut
 * @param store store of the open film
 * @param direction 1 for the next one, -1 for the one before
 */
export function stepToCut(store: EditingStore, direction: -1 | 1): void {
  const state = store.getState();
  const { clips, frames } = getLayout(selectFilm(state));
  const cuts = [...clips.map(({ start }) => start), frames];
  const target =
    direction > 0
      ? cuts.find((cut) => cut > state.frame)
      : cuts.findLast((cut) => cut < state.frame);

  state.seek(target ?? state.frame);
}
