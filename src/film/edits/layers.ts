import { createIds } from '../ids';
import { isFixedTrack } from '../mix';

import type { Film } from '../types';

import type { EditOf } from './types';

/**
 * adds a screen or a sound to a layer
 * @param film film to change
 * @param edit piece to add
 * @returns changed film
 */
export function addPiece(film: Film, edit: EditOf<'addPiece'>): Film {
  const id = createIds(film, 'pieces', 'piece').next().value;

  return { ...film, pieces: [...film.pieces, { ...edit.piece, id }] };
}

/**
 * changes a screen or a sound
 * @param film film to change
 * @param edit piece and the values to replace
 * @returns changed film
 */
export function changePiece(film: Film, edit: EditOf<'changePiece'>): Film {
  return {
    ...film,
    pieces: film.pieces.map((piece) =>
      piece.id === edit.piece ? { ...piece, ...edit.change } : piece,
    ),
  };
}

/**
 * takes a screen or a sound out of the film
 * @param film film to change
 * @param edit piece to remove
 * @returns changed film
 */
export function removePiece(film: Film, edit: EditOf<'removePiece'>): Film {
  return {
    ...film,
    pieces: film.pieces.filter(({ id }) => id !== edit.piece),
  };
}

/**
 * adds a zoom
 * @param film film to change
 * @param edit zoom to add
 * @returns changed film
 */
export function addZoom(film: Film, edit: EditOf<'addZoom'>): Film {
  const id = createIds(film, 'zooms', 'zoom').next().value;

  return { ...film, zooms: [...film.zooms, { ...edit.zoom, id }] };
}

/**
 * changes a zoom
 * @param film film to change
 * @param edit zoom and the values to replace
 * @returns changed film
 */
export function changeZoom(film: Film, edit: EditOf<'changeZoom'>): Film {
  return {
    ...film,
    zooms: film.zooms.map((zoom) =>
      zoom.id === edit.zoom ? { ...zoom, ...edit.change } : zoom,
    ),
  };
}

/**
 * takes a zoom out of the film
 * @param film film to change
 * @param edit zoom to remove
 * @returns changed film
 */
export function removeZoom(film: Film, edit: EditOf<'removeZoom'>): Film {
  return { ...film, zooms: film.zooms.filter(({ id }) => id !== edit.zoom) };
}

/**
 * adds a layer beside the others of its kind, pictures on top, sounds below
 * @param film film to change
 * @param edit layer to add
 * @returns changed film
 */
export function addTrack(film: Film, edit: EditOf<'addTrack'>): Film {
  const { track } = edit;
  const id = createIds(film, 'tracks', track.kind).next().value;
  const face = film.tracks.findIndex(({ kind }) => kind === 'face');
  const sameKind = film.tracks.findIndex(({ kind }) => kind === track.kind);
  const lastSame = film.tracks.findLastIndex(({ kind }) => kind === track.kind);
  const index =
    track.kind === 'screen'
      ? Math.max(0, sameKind === -1 ? face : sameKind)
      : lastSame === -1
        ? film.tracks.length
        : lastSame + 1;

  return { ...film, tracks: film.tracks.toSpliced(index, 0, { ...track, id }) };
}

/**
 * changes a layer
 * @param film film to change
 * @param edit layer and the values to replace
 * @returns changed film
 */
export function changeTrack(film: Film, edit: EditOf<'changeTrack'>): Film {
  return {
    ...film,
    tracks: film.tracks.map((track) =>
      track.id === edit.track ? { ...track, ...edit.change } : track,
    ),
  };
}

/**
 * removes a layer with everything on it
 * @param film film to change
 * @param edit layer to remove
 * @returns changed film
 */
export function removeTrack(film: Film, edit: EditOf<'removeTrack'>): Film {
  const target = film.tracks.find(({ id }) => id === edit.track);

  if (!target || isFixedTrack(target)) {
    return film;
  }

  return {
    ...film,
    tracks: film.tracks.filter(({ id }) => id !== edit.track),
    pieces: film.pieces.filter(({ track }) => track !== edit.track),
  };
}
