import type { Film, Piece, Track } from './types';

const SOUND_KINDS = new Set<Track['kind']>([
  'voice',
  'effect',
  'room',
  'music',
]);

const FIXED_KINDS = new Set<Track['kind']>(['zoom', 'face', 'voice']);

/**
 * tells whether a layer holds sound only
 * @param track layer to look at
 * @returns whether it belongs to the sound layers
 */
export function isSoundTrack(track: Track): boolean {
  return SOUND_KINDS.has(track.kind);
}

/**
 * tells whether a layer belongs to every film and stays
 * @param track layer to look at
 * @returns whether the film has it exactly once
 */
export function isFixedTrack(track: Track): boolean {
  return FIXED_KINDS.has(track.kind);
}

/**
 * works out which layers are heard, and how loud
 * @param film film to mix
 * @returns level in decibels for each layer that is heard
 */
export function mixTracks(film: Film): Map<string, number> {
  const hasSolo = film.tracks.some(({ isSolo }) => isSolo);

  return new Map(
    film.tracks
      .filter(
        ({ isMuted, isHidden, isSolo }) =>
          !isMuted && !isHidden && (!hasSolo || isSolo),
      )
      .map(({ id, gain = 0 }) => [id, gain]),
  );
}

/**
 * works out how loud a piece is, together with its layer
 * @param film film to mix
 * @param piece screen or sound to measure
 * @param levels level of each layer that is heard
 * @returns level in decibels, or nothing when it is not heard
 */
export function getPieceLevel(
  film: Film,
  piece: Piece,
  levels: Map<string, number>,
): number | undefined {
  const level = levels.get(piece.track);
  const track = film.tracks.find(({ id }) => id === piece.track)!;
  // the sound of a screen stays off until it gets a level
  const gain = piece.gain ?? (isSoundTrack(track) ? 0 : undefined);

  return level === undefined || gain === undefined ? undefined : level + gain;
}
