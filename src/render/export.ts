import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { layoutFilm } from '#film';
import { runTool } from '#media';

import { splitFilm } from './chunks';
import { FilterGraph } from './graph';
import { measureLoudness } from './loudness';
import { drawPicture } from './picture';
import { mixSound } from './sound';
import { formatRate } from './sources';

import type { Film } from '#film';

import type { Chunk } from './chunks';
import type { FilmPlan } from './picture';

/** how a film is exported */
export interface ExportConfig {
  /** path or name of ffmpeg */
  ffmpeg: string;
  /** ffmpeg options of the video encoder */
  encoder: string[];
  /** loudness of the finished film in LUFS */
  loudness: number;
  /** parts rendered at the same time */
  parallel: number;
}

/** what to do while a film is exported */
export interface ExportOptions {
  /** stops the export when it is aborted */
  signal?: AbortSignal;
  /** receives the finished share, from 0 to 1 */
  onProgress?: (share: number) => void;
}

/** files of one rendered part */
interface RenderedChunk {
  picture: string;
  sound: string;
}

const AUDIO_BITRATE = '256k';

/**
 * exports a film to an MP4 file
 * @param film film to export
 * @param target path of the finished file
 * @param config how to export it, and what to do while it runs
 */
export async function exportFilm(
  film: Film,
  target: string,
  config: ExportConfig & ExportOptions,
): Promise<void> {
  const layout = layoutFilm(film);
  const plan = { film, layout };
  const chunks = splitFilm(layout);
  const directory = await mkdtemp(join(tmpdir(), 'eddy-export-'));
  const finished = chunks.map(() => 0);

  try {
    const parts = await mapParallel(
      chunks,
      config.parallel,
      async (chunk, index) =>
        renderChunk(plan, chunk, {
          ...config,
          name: join(directory, `part-${index}`),
          onFrames: (frames) => {
            finished[index] = frames;
            config.onProgress?.(
              finished.reduce((sum, count) => sum + count, 0) / layout.frames,
            );
          },
        }),
    );

    await joinChunks(parts, target, { ...config, directory });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

/**
 * lists the ffmpeg arguments that render one part of a film
 * @param plan film with its layout
 * @param chunk part to render
 * @param output where it goes
 * @param output.encoder ffmpeg options of the video encoder
 * @param output.files paths for picture and sound
 * @returns arguments for ffmpeg
 */
export function buildChunkArgs(
  plan: FilmPlan,
  chunk: Chunk,
  output: { encoder: string[]; files: RenderedChunk },
): string[] {
  const { encoder, files } = output;
  const graph = new FilterGraph();
  const picture = drawPicture(graph, plan, chunk);
  const sound = mixSound(graph, plan, chunk);

  return [
    '-y',
    '-nostdin',
    '-progress',
    'pipe:1',
    ...graph.toArgs(),
    '-map',
    `[${picture}]`,
    '-frames:v',
    String(chunk.end - chunk.start),
    '-r',
    formatRate(plan.film.rate),
    ...encoder,
    '-pix_fmt',
    'yuv420p',
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    files.picture,
    '-map',
    `[${sound}]`,
    '-c:a',
    'pcm_s24le',
    files.sound,
  ];
}

/**
 * renders one part of a film
 * @param plan film with its layout
 * @param chunk part to render
 * @param context how to render it
 * @returns paths of its picture and sound
 */
async function renderChunk(
  plan: FilmPlan,
  chunk: Chunk,
  context: ExportConfig &
    ExportOptions & { name: string; onFrames: (frames: number) => void },
): Promise<RenderedChunk> {
  const { ffmpeg, encoder, signal, name, onFrames } = context;
  const files = { picture: `${name}.mp4`, sound: `${name}.wav` };

  await runTool(ffmpeg, buildChunkArgs(plan, chunk, { encoder, files }), {
    signal,
    onLine: (line) => {
      const [key, value] = line.split('=', 2);

      if (key === 'frame') {
        onFrames(Number(value));
      }
    },
  });

  return files;
}

/**
 * joins the parts, with the sound encoded in one piece so it never drifts
 * @param parts rendered parts in film order
 * @param target path of the finished file
 * @param context how to join them
 */
async function joinChunks(
  parts: RenderedChunk[],
  target: string,
  context: ExportConfig & ExportOptions & { directory: string },
): Promise<void> {
  const { ffmpeg, loudness, signal, directory } = context;
  const pictures = join(directory, 'pictures.txt');
  const sounds = join(directory, 'sounds.txt');
  const listFiles = (files: string[]): string =>
    files.map((file) => `file '${file}'`).join('\n');

  await writeFile(pictures, listFiles(parts.map(({ picture }) => picture)));
  await writeFile(sounds, listFiles(parts.map(({ sound }) => sound)));

  const readList = ['-f', 'concat', '-safe', '0', '-i'];
  const leveling = await measureLoudness([...readList, sounds], {
    ffmpeg,
    loudness,
    signal,
  });

  await runTool(
    ffmpeg,
    [
      '-y',
      '-nostdin',
      ...readList,
      pictures,
      ...readList,
      sounds,
      '-map',
      '0:v',
      '-map',
      '1:a',
      '-c:v',
      'copy',
      ...leveling,
      '-c:a',
      'aac',
      '-b:a',
      AUDIO_BITRATE,
      '-movflags',
      '+faststart',
      target,
    ],
    { signal },
  );
}

/**
 * runs a task for every item, a few at the same time
 * @param items items in order
 * @param limit tasks that may run together
 * @param run task for one item
 * @returns results in the order of the items
 */
async function mapParallel<Item, Result>(
  items: Item[],
  limit: number,
  run: (item: Item, index: number) => Promise<Result>,
): Promise<Result[]> {
  const results: Result[] = [];
  const queue = items.entries();

  await Promise.all(
    Array.from({ length: limit }, async () => {
      for (const [index, item] of queue) {
        results[index] = await run(item, index);
      }
    }),
  );

  return results;
}
