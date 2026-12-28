import {
  addClips,
  cutRanges,
  moveClip,
  removeClip,
  restoreRange,
  setJoin,
  splitClip,
  trimClip,
} from './edits/clips';
import {
  addPiece,
  addTrack,
  addZoom,
  changePiece,
  changeTrack,
  changeZoom,
  removePiece,
  removeTrack,
  removeZoom,
} from './edits/layers';
import {
  addLines,
  addTake,
  changeLine,
  moveLine,
  removeLine,
  removeTake,
} from './edits/script';
import { chooseTake } from './edits/takes';
import { createIds } from './ids';

import type { Edit, EditOf } from './edits/types';
import type { Film, Track } from './types';

type EditHandlers = {
  [T in Edit['type']]: (film: Film, edit: EditOf<T>) => Film;
};

const HANDLERS: EditHandlers = {
  rename: (film, { name }) => ({ ...film, name }),
  addSource: (film, { source }) => ({
    ...film,
    sources: [
      ...film.sources,
      { ...source, id: createIds(film, 'sources', 'source').next().value },
    ],
  }),
  addClips,
  trimClip,
  splitClip,
  moveClip,
  removeClip,
  cutRanges,
  restoreRange,
  setJoin,
  addPiece,
  changePiece,
  removePiece,
  addZoom,
  changeZoom,
  removeZoom,
  addTrack,
  changeTrack,
  removeTrack,
  setLanguage: (film, { language }) => ({ ...film, language }),
  addLines,
  changeLine,
  moveLine,
  removeLine,
  addTake,
  removeTake,
  chooseTake,
};

const FACE_EDITS = new Set<Edit['type']>([
  'addClips',
  'trimClip',
  'splitClip',
  'moveClip',
  'removeClip',
  'cutRanges',
  'restoreRange',
  'setJoin',
  'chooseTake',
]);

const ZOOM_EDITS = new Set<Edit['type']>([
  'addZoom',
  'changeZoom',
  'removeZoom',
]);

/**
 * applies one change to a film
 * @param film film before the change
 * @param edit change to make
 * @returns film after the change, or the same film when its layer is locked
 */
export function applyEdit<T extends Edit['type']>(
  film: Film,
  edit: EditOf<T>,
): Film {
  if (findTouchedTracks(film, edit).some(({ isLocked }) => isLocked)) {
    return film;
  }

  const handle: (film: Film, edit: EditOf<T>) => Film = HANDLERS[edit.type];

  return handle(film, edit);
}

/**
 * applies several changes one after the other
 * @param film film before the changes
 * @param edits changes in order
 * @returns film after all of them
 */
export function applyEdits(film: Film, edits: Edit[]): Film {
  return edits.reduce((current, edit) => applyEdit(current, edit), film);
}

/**
 * finds the layers an edit would change
 * @param film film before the change
 * @param edit change to make
 * @returns layers whose content changes
 */
function findTouchedTracks(film: Film, edit: Edit): Track[] {
  const ids = new Set<string | undefined>();

  if (edit.type === 'addPiece') {
    ids.add(edit.piece.track);
  } else if (edit.type === 'changePiece' || edit.type === 'removePiece') {
    ids.add(film.pieces.find(({ id }) => id === edit.piece)?.track);
    ids.add(edit.type === 'changePiece' ? edit.change.track : undefined);
  } else if (edit.type === 'removeTrack') {
    ids.add(edit.track);
  }

  return film.tracks.filter(
    ({ id, kind }) =>
      ids.has(id) ||
      (kind === 'face' && FACE_EDITS.has(edit.type)) ||
      (kind === 'zoom' && ZOOM_EDITS.has(edit.type)),
  );
}
