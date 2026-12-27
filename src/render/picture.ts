import { arrange, getRampFrames, listScreens, toSeconds } from '#film';

import { fillBox, fitPicture, formatRate, openSource } from './sources';

import type {
  Box,
  Film,
  FilmLayout,
  Join,
  PlacedClip,
  PlacedPiece,
  PlacedZoom,
} from '#film';

import type { Chunk } from './chunks';
import type { FilterGraph } from './graph';

/** film with its layout, as every part needs both */
export interface FilmPlan {
  film: Film;
  layout: FilmLayout;
}

/** picture stream with its length in frames */
interface Stream {
  label: string;
  frames: number;
}

/** names ffmpeg uses for the transitions */
const XFADES: Record<Join['kind'], string> = {
  dissolve: 'fade',
  push: 'slideleft',
  wipe: 'wiperight',
  zoom: 'zoomin',
  blur: 'hblur',
  black: 'fadeblack',
  white: 'fadewhite',
};

/**
 * draws the picture of one part of the film
 * @param graph graph to draw into
 * @param plan film with its layout
 * @param chunk part to draw
 * @returns label of the finished picture
 */
export function drawPicture(
  graph: FilterGraph,
  plan: FilmPlan,
  chunk: Chunk,
): string {
  const { film, layout } = plan;
  const pieces = listScreens(film)
    .flatMap((track) =>
      layout.pieces.filter(({ piece }) => piece.track === track),
    )
    .filter(({ start, end }) => start < chunk.end && end > chunk.start);
  const faces = pieces.filter(({ piece }) => getBoxes(film, piece).face);
  const face = drawFace(graph, plan, chunk);
  const [base, ...copies] = graph.addSplit(
    [face],
    [`split=${faces.length + 1}`],
    faces.length + 1,
  );

  const picture = pieces.reduce((below, placed) => {
    const boxes = getBoxes(film, placed.piece);
    const withScreen = layScreen(graph, film, {
      below,
      placed,
      chunk,
      box: boxes.screen,
    });

    return boxes.face
      ? layFace(graph, film, {
          below: withScreen,
          face: copies[faces.indexOf(placed)]!,
          placed,
          chunk,
          box: boxes.face,
        })
      : withScreen;
  }, base!);

  return graph.addChain(
    [picture],
    [`trim=end_frame=${chunk.end - chunk.start}`, 'format=yuv420p'],
  );
}

/**
 * works out the boxes of a screen
 * @param film film it belongs to
 * @param piece screen to place
 * @returns box of the screen, and of the face if it moves
 */
function getBoxes(
  film: Film,
  piece: PlacedPiece['piece'],
): ReturnType<typeof arrange> {
  return arrange(piece.place ?? 'full', film.size);
}

/**
 * draws the main lane with its zooms and transitions
 * @param graph graph to draw into
 * @param plan film with its layout
 * @param chunk part to draw
 * @returns label of the picture
 */
function drawFace(graph: FilterGraph, plan: FilmPlan, chunk: Chunk): string {
  const { film } = plan;

  if (film.tracks.some(({ kind, isHidden }) => kind === 'face' && isHidden)) {
    return graph.addChain([], [paintBlack(film)]);
  }

  const groups: PlacedClip[][] = [];

  for (const placed of chunk.clips) {
    const last = groups.at(-1);

    if (last && !placed.join) {
      last.push(placed);
    } else {
      groups.push([placed]);
    }
  }

  return groups
    .map((group) => ({
      stream: drawGroup(graph, plan, { group, chunk }),
      join: group[0]!.join,
    }))
    .reduce<Stream | undefined>(
      (before, { stream, join }) =>
        before && join
          ? crossOver(graph, film, {
              before,
              after: stream,
              kind: join.kind,
              frames: join.end - join.start,
            })
          : stream,
      undefined,
    )!.label;
}

/**
 * draws clips that follow each other with plain cuts
 * @param graph graph to draw into
 * @param plan film with its layout
 * @param context what to draw
 * @param context.group clips between two transitions
 * @param context.chunk part of the film they belong to
 * @returns their picture, with the extra frames transitions need
 */
function drawGroup(
  graph: FilterGraph,
  plan: FilmPlan,
  context: { group: PlacedClip[]; chunk: Chunk },
): Stream {
  const { group, chunk } = context;
  const streams = group.map((placed) => {
    const next = chunk.clips[chunk.clips.indexOf(placed) + 1];

    return drawClip(graph, plan, {
      placed,
      start: placed.join?.start ?? placed.start,
      end: next?.join?.end ?? placed.end,
    });
  });
  const speed = formatRate(plan.film.rate);

  return {
    label: graph.addChain(
      streams.map(({ label }) => label),
      [
        `concat=n=${streams.length}:v=1:a=0`,
        `fps=${speed}`,
        'settb=AVTB',
        'setpts=PTS-STARTPTS',
      ],
    ),
    frames: streams.reduce((sum, { frames }) => sum + frames, 0),
  };
}

/**
 * draws one clip with its zooms
 * @param graph graph to draw into
 * @param plan film with its layout
 * @param range what to draw
 * @param range.placed clip to draw
 * @param range.start first film frame, which may be before the clip
 * @param range.end film frame after the last one, which may be after the clip
 * @returns picture of the clip
 */
function drawClip(
  graph: FilterGraph,
  plan: FilmPlan,
  range: { placed: PlacedClip; start: number; end: number },
): Stream {
  const { placed, start, end } = range;
  const { film, layout } = plan;
  const { clip, source } = placed;
  const shift = clip.in - placed.start;
  const frames = end - start;

  // a voice without a picture leaves the screens to tell the story
  if (source.kind === 'audio') {
    return {
      label: graph.addChain(
        [],
        [paintBlack(film), `trim=end_frame=${frames}`, 'format=yuv420p'],
      ),
      frames,
    };
  }

  const { input, missing } = openSource(graph, source, {
    frames: { start: start + shift, end: end + shift },
    rate: film.rate,
  });
  const isZoomShown = film.tracks.some(
    ({ kind, isHidden }) => kind === 'zoom' && !isHidden,
  );
  const zooms = layout.zooms.filter(
    ({ zoom }) => isZoomShown && zoom.clip === clip.id,
  );

  return {
    label: graph.addChain(
      [`${input}:v`],
      [
        ...fitPicture(source, {
          missing,
          frames,
          rate: film.rate,
          size: film.size,
        }),
        ...zooms.map((zoom) => moveCloser(zoom, { film, first: start })),
      ],
    ),
    frames,
  };
}

/**
 * writes the filter for a black picture as large as the film
 * @param film film that needs it
 * @returns filter without an end
 */
function paintBlack(film: Film): string {
  const { size, rate } = film;

  return `color=c=black:s=${size.width}x${size.height}:r=${formatRate(rate)}`;
}

/**
 * writes the filter for a zoom, with positions finer than a pixel
 * @param placed zoom with its film position
 * @param context stream it is applied to
 * @param context.film film it belongs to
 * @param context.first film frame the stream begins with
 * @returns filter that moves in and out like the preview
 */
function moveCloser(
  placed: PlacedZoom,
  context: { film: Film; first: number },
): string {
  const { zoom, start, end } = placed;
  const { film, first } = context;
  const length = end - start;
  const elapsed = `(on-${start - first})`;
  const share = `st(0,clip(min(${elapsed},${length}-${elapsed})/${getRampFrames(length, film.rate)},0,1))`;
  const eased = 'ld(0)*ld(0)*(3-2*ld(0))';
  const visible = `st(1,1/(1+${zoom.scale - 1}*${eased}))`;
  const locate = (unit: 'W' | 'H', center: number, isFar: boolean): string =>
    `'${share};${visible};${unit}*(clip(${center}-ld(1)/2,0,1-ld(1))${isFar ? '+ld(1)' : ''})'`;
  const [left, right] = [false, true].map((isFar) =>
    locate('W', zoom.x, isFar),
  );
  const [top, bottom] = [false, true].map((isFar) =>
    locate('H', zoom.y, isFar),
  );

  return [
    `perspective=x0=${left}:y0=${top}:x1=${right}:y1=${top}`,
    `x2=${left}:y2=${bottom}:x3=${right}:y3=${bottom}`,
    'interpolation=cubic:sense=source:eval=frame',
  ].join(':');
}

/**
 * joins two pictures with a transition
 * @param graph graph to draw into
 * @param film film they belong to
 * @param join pictures and transition
 * @param join.before picture that leaves
 * @param join.after picture that arrives
 * @param join.kind look of the transition
 * @param join.frames length of the transition
 * @returns joined picture
 */
function crossOver(
  graph: FilterGraph,
  film: Film,
  join: { before: Stream; after: Stream; kind: Join['kind']; frames: number },
): Stream {
  const { before, after, kind, frames } = join;
  const offset = before.frames - frames;

  return {
    label: graph.addChain(
      [before.label, after.label],
      [
        `xfade=transition=${XFADES[kind]}:duration=${toSeconds(frames, film.rate)}:offset=${toSeconds(offset, film.rate)}`,
      ],
    ),
    frames: offset + after.frames,
  };
}

/**
 * lays a screen over the picture
 * @param graph graph to draw into
 * @param film film it belongs to
 * @param context what to lay where
 * @param context.below picture so far
 * @param context.placed screen with its film position
 * @param context.chunk part of the film that is drawn
 * @param context.box where it goes
 * @returns picture with the screen
 */
function layScreen(
  graph: FilterGraph,
  film: Film,
  context: { below: string; placed: PlacedPiece; chunk: Chunk; box: Box },
): string {
  const { below, placed, chunk, box } = context;
  const { piece, source } = placed;
  const start = Math.max(placed.start, chunk.start);
  const end = Math.min(placed.end, chunk.end);
  const shift = piece.in - placed.start;
  const { input, missing } = openSource(graph, source, {
    frames: { start: start + shift, end: end + shift },
    rate: film.rate,
  });
  const screen = graph.addChain(
    [`${input}:v`],
    [
      ...fitPicture(source, {
        missing,
        frames: end - start,
        rate: film.rate,
        size: box,
      }),
      `setpts=PTS+${toSeconds(start - chunk.start, film.rate)}/TB`,
    ],
  );

  return graph.addChain(
    [below, screen],
    [`overlay=${box.x}:${box.y}:eof_action=pass`],
  );
}

/**
 * lays the face over a screen that takes its place
 * @param graph graph to draw into
 * @param film film it belongs to
 * @param context what to lay where
 * @param context.below picture with the screen
 * @param context.face picture of the main lane
 * @param context.placed screen with its film position
 * @param context.chunk part of the film that is drawn
 * @param context.box where the face goes
 * @returns picture with the face
 */
function layFace(
  graph: FilterGraph,
  film: Film,
  context: {
    below: string;
    face: string;
    placed: PlacedPiece;
    chunk: Chunk;
    box: Box;
  },
): string {
  const { below, face, placed, chunk, box } = context;
  const small = graph.addChain([face], fillBox(box));
  const cut = box.isRound
    ? graph.addChain([small, drawCircle(graph, film, box)], ['alphamerge'])
    : small;
  const first = placed.start - chunk.start;
  const last = placed.end - chunk.start - 1;

  return graph.addChain(
    [below, cut],
    [`overlay=${box.x}:${box.y}:enable='between(n,${first},${last})'`],
  );
}

/**
 * draws a white circle with a smooth edge to cut a picture with
 * @param graph graph to draw into
 * @param film film it belongs to
 * @param box box the circle fills
 * @returns label of the mask
 */
function drawCircle(graph: FilterGraph, film: Film, box: Box): string {
  const radius = box.width / 2;
  const distance = `hypot(X+0.5-${radius},Y+0.5-${radius})`;

  return graph.addChain(
    [],
    [
      `color=c=black:s=${box.width}x${box.height}:r=${formatRate(film.rate)}`,
      // drawn once and repeated, as this filter is slow
      'trim=end_frame=1',
      'format=gray',
      `geq=lum='clip((${radius}-${distance}+0.5)*255,0,255)'`,
      'loop=loop=-1:size=1',
      `setpts=N/(${formatRate(film.rate)})/TB`,
    ],
  );
}
