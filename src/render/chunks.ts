import type { FilmLayout, PlacedClip, Span } from '#film';

/** part of the film rendered in one ffmpeg run */
export interface Chunk extends Span {
  clips: PlacedClip[];
}

/** clips in one run, as each keeps a decoder with its frames in memory */
const MAX_CLIPS = 12;

/**
 * splits a film into parts that can be rendered side by side
 * @param layout clips with their film positions
 * @param maxClips clips in one part, more only while transitions follow each other
 * @returns parts in film order, none of them ending inside a transition
 */
export function splitFilm(layout: FilmLayout, maxClips = MAX_CLIPS): Chunk[] {
  const chunks: Chunk[] = [];

  for (const placed of layout.clips) {
    const last = chunks.at(-1);

    if (last && (placed.join || last.clips.length < maxClips)) {
      last.clips.push(placed);
      last.end = placed.end;
    } else {
      chunks.push({ start: placed.start, end: placed.end, clips: [placed] });
    }
  }

  return chunks;
}
