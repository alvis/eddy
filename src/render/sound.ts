import { getPieceLevel, mixTracks, toSeconds } from '#film';

import { MICROSECONDS, openSource } from './sources';

import type { Film, PlacedClip, PlacedPiece } from '#film';

import type { Chunk } from './chunks';
import type { FilterGraph } from './graph';
import type { FilmPlan } from './picture';

/** samples per second of the finished film */
export const SAMPLE_RATE = 48_000;

/** fade at each cut in seconds, too short to hear but enough to avoid a click */
const CUT_FADE = 0.005;

/** samples in one step of a fade, small enough that no step is heard */
const FADE_STEP = 128;

/**
 * mixes the sound of one part of the film
 * @param graph graph to mix into
 * @param plan film with its layout
 * @param chunk part to mix
 * @returns label of the finished sound
 */
export function mixSound(
  graph: FilterGraph,
  plan: FilmPlan,
  chunk: Chunk,
): string {
  const { film, layout } = plan;
  const levels = mixTracks(film);
  const voice = film.tracks.find(({ kind }) => kind === 'voice')!;
  const voices = chunk.clips.map((placed) =>
    addVoice(graph, film, { placed, isHeard: levels.has(voice.id) }),
  );
  const speech = graph.addChain(voices, [
    `concat=n=${voices.length}:v=0:a=1`,
    `volume=${levels.get(voice.id) ?? 0}dB`,
  ]);

  const sounds = layout.pieces
    .filter(({ start, end }) => start < chunk.end && end > chunk.start)
    .flatMap((placed) => {
      const gain = getPieceLevel(film, placed.piece, levels);

      return gain === undefined || !placed.source.hasSound
        ? []
        : addSound(graph, film, { placed, chunk, gain });
    });

  return graph.addChain(
    [speech, ...sounds],
    [
      `amix=inputs=${sounds.length + 1}:normalize=0:duration=first`,
      `atrim=end_sample=${countSamples(film, chunk.start, chunk.end)}`,
    ],
  );
}

/**
 * counts the samples between two frames, without adding up rounding errors
 * @param film film to measure
 * @param start first frame
 * @param end frame after the last one
 * @returns exact number of samples
 */
export function countSamples(film: Film, start: number, end: number): number {
  return toSample(film, end) - toSample(film, start);
}

/**
 * finds the sample a frame begins with
 * @param film film to measure
 * @param frame position in the film
 * @returns number of samples before it
 */
function toSample(film: Film, frame: number): number {
  return Math.round(toSeconds(frame, film.rate) * SAMPLE_RATE);
}

/**
 * adds the sound of a clip
 * @param graph graph to mix into
 * @param film film it belongs to
 * @param context what to add
 * @param context.placed clip with its film position
 * @param context.isHeard whether the voice layer is heard
 * @returns label of a sound exactly as long as the clip
 */
function addVoice(
  graph: FilterGraph,
  film: Film,
  context: { placed: PlacedClip; isHeard: boolean },
): string {
  const { placed, isHeard } = context;
  const { clip, source } = placed;
  const samples = countSamples(film, placed.start, placed.end);

  if (!isHeard || !source.hasSound) {
    return graph.addChain(
      [],
      [
        `anullsrc=r=${SAMPLE_RATE}:cl=stereo`,
        `atrim=end_sample=${samples}`,
        'aformat=sample_fmts=fltp',
      ],
    );
  }

  const { input, from } = openSource(graph, source, {
    frames: { start: clip.in, end: clip.out },
    rate: film.rate,
  });

  return graph.addChain(
    [`${input}:a`],
    [
      ...readSound(toSeconds(clip.in, film.rate) - from, samples),
      `afade=t=in:d=${CUT_FADE}`,
      `afade=t=out:st=${samples / SAMPLE_RATE - CUT_FADE}:d=${CUT_FADE}`,
    ],
  );
}

/**
 * adds a sound from one of the layers
 * @param graph graph to mix into
 * @param film film it belongs to
 * @param context what to add
 * @param context.placed piece with its film position
 * @param context.chunk part of the film that is mixed
 * @param context.gain level in decibels
 * @returns label of the sound at its place in the part
 */
function addSound(
  graph: FilterGraph,
  film: Film,
  context: { placed: PlacedPiece; chunk: Chunk; gain: number },
): string {
  const { placed, chunk, gain } = context;
  const { piece, source } = placed;
  const start = Math.max(placed.start, chunk.start);
  const end = Math.min(placed.end, chunk.end);
  const first = piece.in + start - placed.start;
  const { input, from } = openSource(graph, source, {
    frames: { start: first, end: first + end - start },
    rate: film.rate,
  });

  return graph.addChain(
    [`${input}:a`],
    [
      ...readSound(
        toSeconds(first, film.rate) - from,
        countSamples(film, start, end),
      ),
      `volume=${gain}dB`,
      ...fade(film, placed, start),
      `adelay=${countSamples(film, chunk.start, start)}S:all=1`,
    ],
  );
}

/**
 * lists the filters that read an exact stretch of sound
 * @param skip seconds between the opened position and the first sample
 * @param samples exact length
 * @returns filters in order
 */
function readSound(skip: number, samples: number): string[] {
  const start = skip.toFixed(MICROSECONDS);

  return [
    `atrim=start=${start}`,
    `asetpts=PTS-${start}/TB`,
    // fills the gap when the sound begins later than the picture
    `aresample=${SAMPLE_RATE}:async=1:first_pts=0`,
    'aformat=sample_fmts=fltp:channel_layouts=stereo',
    'apad',
    `atrim=end_sample=${samples}`,
  ];
}

/**
 * writes the fades of a piece, which go on where the last part stopped
 * @param film film it belongs to
 * @param placed piece with its film position
 * @param start first film frame of this part of the piece
 * @returns filters in order, none without fades
 */
function fade(film: Film, placed: PlacedPiece, start: number): string[] {
  const { fadeIn = 0, fadeOut = 0 } = placed.piece;
  const elapsed = `(t+${toSeconds(start - placed.start, film.rate)})`;
  const length = toSeconds(placed.end - placed.start, film.rate);
  const ramps = [
    ...(fadeIn ? [`${elapsed}/${toSeconds(fadeIn, film.rate)}`] : []),
    ...(fadeOut
      ? [`(${length}-${elapsed})/${toSeconds(fadeOut, film.rate)}`]
      : []),
  ];

  return ramps.length > 0
    ? [
        `asetnsamples=${FADE_STEP}`,
        ...ramps.map((ramp) => `volume='clip(${ramp},0,1)':eval=frame`),
      ]
    : [];
}
