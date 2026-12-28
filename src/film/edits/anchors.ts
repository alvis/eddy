import type { Clip, Film, Piece, Track } from '../types';

/** clip that a cut left behind, with the clip it came from */
export interface Remainder {
  origin: string;
  clip: Clip;
}

/** layers whose sound starts from its beginning when the film gets shorter */
const BED_KINDS = new Set<Track['kind']>(['music', 'room']);

/**
 * moves pieces and zooms to the clips that hold their moment after a cut
 * @param film film before the cut
 * @param remainders clips after the cut, in film order
 * @returns film with the new clips and everything beside them still in place
 */
export function replaceClips(film: Film, remainders: Remainder[]): Film {
  const clips = remainders.map(({ clip }) => clip);

  return {
    ...film,
    clips: clips.map((clip, index) =>
      index === 0 ? { ...clip, join: undefined } : clip,
    ),
    pieces: film.pieces.flatMap((piece) => {
      const home = findHome(piece, remainders);

      return home
        ? { ...piece, clip: home.id }
        : carryPiece(film, piece, remainders);
    }),
    zooms: film.zooms.flatMap((zoom) => {
      const home = findHome(zoom, remainders);

      return home ? { ...zoom, clip: home.id } : [];
    }),
  };
}

/**
 * finds the remaining part of a clip that holds a moment, or the next part
 * @param anchor clip and source frame to look for
 * @param anchor.clip id of the clip before the cut
 * @param anchor.at source frame of the moment
 * @param remainders clips after the cut
 * @returns the part, or nothing when the clip is gone
 */
function findHome(
  anchor: { clip: string; at: number },
  remainders: Remainder[],
): Clip | undefined {
  const parts = remainders
    .filter(({ origin }) => origin === anchor.clip)
    .map(({ clip }) => clip);

  return parts.find((clip) => anchor.at < clip.out) ?? parts.at(-1);
}

/**
 * keeps the part of a piece that lasts beyond a removed clip
 * @param film film before the clip was removed
 * @param piece piece that began in the removed clip
 * @param remainders clips after the cut
 * @returns the shortened piece, or nothing when it ended with the clip
 */
function carryPiece(
  film: Film,
  piece: Piece,
  remainders: Remainder[],
): Piece[] {
  const index = film.clips.findIndex(({ id }) => id === piece.clip);
  const survivor = film.clips.findIndex(
    ({ id }, position) =>
      position > index && remainders.some(({ origin }) => origin === id),
  );
  const next = remainders.find(
    ({ origin }) => origin === film.clips[survivor]?.id,
  )?.clip;
  // time between the start of the piece and the next clip that is still there
  const lost = film.clips
    .slice(index, survivor)
    .reduce((sum, clip) => sum + clip.out - clip.in, -getOffset(piece, film));

  if (!next || piece.length <= lost) {
    return [];
  }

  const { kind } = film.tracks.find(({ id }) => id === piece.track)!;

  return [
    {
      ...piece,
      clip: next.id,
      at: next.in,
      length: piece.length - lost,
      in: BED_KINDS.has(kind) ? piece.in : piece.in + lost,
    },
  ];
}

/**
 * measures how far into its clip a piece begins
 * @param piece piece to measure
 * @param film film it belongs to
 * @returns frames from the start of the clip
 */
function getOffset(piece: Piece, film: Film): number {
  const clip = film.clips.find(({ id }) => id === piece.clip)!;

  return Math.max(0, piece.at - clip.in);
}
