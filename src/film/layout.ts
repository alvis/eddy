import type { Clip, Film, Join, Piece, Source, Zoom } from './types';

/** range of film frames, `end` is the first frame after it */
export interface Span {
  start: number;
  end: number;
}

/** transition with the film frames it covers */
export interface PlacedJoin extends Span {
  kind: Join['kind'];
}

/** clip with its place in the film */
export interface PlacedClip extends Span {
  clip: Clip;
  source: Source;
  join?: PlacedJoin;
}

/** piece with its place in the film */
export interface PlacedPiece extends Span {
  piece: Piece;
  source: Source;
}

/** zoom with its place in the film */
export interface PlacedZoom extends Span {
  zoom: Zoom;
}

/** where everything in a film begins and ends */
export interface FilmLayout {
  /** length of the film in frames */
  frames: number;
  clips: PlacedClip[];
  pieces: PlacedPiece[];
  zooms: PlacedZoom[];
}

/**
 * works out where everything in a film begins and ends
 * @param film film to lay out
 * @returns clips, pieces and zooms with film positions
 */
export function layoutFilm(film: Film): FilmLayout {
  const sources = new Map(film.sources.map((source) => [source.id, source]));
  const clips = placeClips(film.clips, sources);
  const frames = clips.at(-1)?.end ?? 0;
  const clipsById = new Map(clips.map((placed) => [placed.clip.id, placed]));

  const pieces = film.pieces
    .map((piece) => {
      const start = getAnchorStart(piece, clipsById.get(piece.clip)!);

      return {
        piece,
        source: sources.get(piece.source)!,
        start,
        end: Math.min(start + piece.length, frames),
      };
    })
    .filter(isVisible);

  const zooms = film.zooms
    .map((zoom) => {
      const placed = clipsById.get(zoom.clip)!;
      const start = getAnchorStart(zoom, placed);

      return { zoom, start, end: Math.min(start + zoom.length, placed.end) };
    })
    .filter(isVisible);

  return { frames, clips, pieces, zooms };
}

/**
 * finds the clip shown at a film frame
 * @param layout film layout
 * @param frame position in the film
 * @returns the clip, or the last one for a position after the end
 */
export function findClipAt(
  layout: FilmLayout,
  frame: number,
): PlacedClip | undefined {
  return layout.clips.find(({ end }) => frame < end) ?? layout.clips.at(-1);
}

/**
 * tells how many frames a source offers
 * @param source source to measure
 * @returns its length, without limit for a still picture
 */
export function getAvailableFrames(source: Source): number {
  return source.frames ?? Infinity;
}

/**
 * puts the clips of the main lane one after the other
 * @param clips clips in film order
 * @param sources sources by id
 * @returns clips with film positions
 */
function placeClips(clips: Clip[], sources: Map<string, Source>): PlacedClip[] {
  const placed: PlacedClip[] = [];

  for (const clip of clips) {
    const previous = placed.at(-1);
    const start = previous?.end ?? 0;

    placed.push({
      clip,
      source: sources.get(clip.source)!,
      start,
      end: start + clip.out - clip.in,
      join: previous && placeJoin(clip, previous),
    });
  }

  return placed;
}

/**
 * places a transition around the cut before a clip
 * @param clip clip the transition leads into
 * @param previous clip before it
 * @returns transition with film positions, if there is one
 */
function placeJoin(clip: Clip, previous: PlacedClip): PlacedJoin | undefined {
  if (!clip.join) {
    return undefined;
  }

  // each clip gives at most half of its length, so two joins never meet
  const frames = Math.min(
    clip.join.frames,
    previous.end - previous.start,
    clip.out - clip.in,
  );
  const start = previous.end - Math.floor(frames / 2);

  return { kind: clip.join.kind, start, end: start + frames };
}

/**
 * finds where something tied to a clip begins
 * @param anchor piece or zoom tied to a moment of the clip
 * @param placed clip with its film position
 * @returns film frame inside the clip, or its edge when the moment was trimmed away
 */
function getAnchorStart(anchor: Piece | Zoom, placed: PlacedClip): number {
  const offset = Math.max(0, anchor.at - placed.clip.in);

  return Math.min(placed.start + offset, placed.end);
}

/**
 * tells whether anything is left of a span
 * @param span range of film frames
 * @returns whether it lasts at least one frame
 */
function isVisible(span: Span): boolean {
  return span.end > span.start;
}
