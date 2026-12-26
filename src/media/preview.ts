import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { LEVEL_MAX, PREVIEW_FILES, STRIP_COLUMNS } from '#bridge';
import { LEVELS_PER_SECOND, toSeconds } from '#film';

import { runTool } from './tool';

import type { FrameRate, Source } from '#film';

/** height of the small pictures */
const STRIP_HEIGHT = 72;

/** height of the copy, sharp enough for the viewer */
const PREVIEW_HEIGHT = 720;

/** filter that makes large pictures smaller and leaves small ones */
const LIMIT_HEIGHT = `scale=-2:'min(${PREVIEW_HEIGHT},trunc(ih/2)*2)'`;

/** frames between two complete pictures, so every jump is short */
const KEYFRAME_INTERVAL = 15;

/** samples per second that are enough to measure loudness */
const LEVEL_SAMPLE_RATE = 8000;

/** quietest level that is told apart, in decibels */
const QUIETEST = -72;

/** unit of the times ffmpeg reports */
const MICROSECONDS_PER_SECOND = 1_000_000;

/** decibels for ten times the pressure */
const DECIBELS_PER_DECADE = 20;

/** size of one sample in bytes */
const SAMPLE_BYTES = 2;

/** highest value of a sample */
const SAMPLE_MAX = 32_768;

/** maps HLG and HDR10 pictures to standard range */
export const TONE_MAPPING = [
  'zscale=t=linear:npl=100',
  'format=gbrpf32le',
  'zscale=p=bt709',
  'tonemap=hable:desat=0',
  'zscale=t=bt709:m=bt709:r=tv',
];

/** how preview files are made */
export interface PreviewConfig {
  /** path or name of ffmpeg */
  ffmpeg: string;
  /** folder that holds one folder for each source */
  directory: string;
  /** frame rate of the film */
  rate: FrameRate;
  /** receives the finished share, from 0 to 1 */
  onProgress?: (share: number) => void;
}

/**
 * makes the files the app needs to play and draw a source
 * @param source source to prepare
 * @param config how to make them
 */
export async function makePreview(
  source: Omit<Source, 'id'>,
  config: PreviewConfig,
): Promise<void> {
  const target = join(config.directory, source.key);

  // a folder with its final name is always complete
  if (existsSync(target)) {
    return;
  }

  await mkdir(config.directory, { recursive: true });

  const directory = await mkdtemp(join(config.directory, 'draft-'));

  await Promise.all([
    source.hasSound && writeLevels(source, { ...config, directory }),
    source.kind === 'image'
      ? writeStill(source, { ...config, directory })
      : writeCopy(source, { ...config, directory }),
    source.kind === 'video' && writeStrip(source, { ...config, directory }),
  ]);
  await rename(directory, target);
}

/**
 * writes a smaller copy of a still picture
 * @param source source to copy
 * @param config how to write it
 */
async function writeStill(
  source: Omit<Source, 'id'>,
  config: PreviewConfig,
): Promise<void> {
  await runTool(config.ffmpeg, [
    '-y',
    '-nostdin',
    '-i',
    source.path,
    '-frames:v',
    '1',
    '-vf',
    `${LIMIT_HEIGHT},format=yuvj420p`,
    '-q:v',
    '3',
    join(config.directory, PREVIEW_FILES.still),
  ]);
}

/**
 * writes the small copy the viewer plays
 * @param source source to copy
 * @param config how to write it
 */
async function writeCopy(
  source: Omit<Source, 'id'>,
  config: PreviewConfig,
): Promise<void> {
  const { ffmpeg, directory, rate, onProgress } = config;
  const picture = [
    '-vf',
    [
      `fps=${rate.num}/${rate.den}:start_time=0`,
      ...(source.isHdr ? TONE_MAPPING : []),
      LIMIT_HEIGHT,
      'format=yuv420p',
    ].join(','),
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '23',
    '-bf',
    '0',
    '-g',
    String(KEYFRAME_INTERVAL),
  ];

  await runTool(
    ffmpeg,
    [
      '-y',
      '-nostdin',
      '-progress',
      'pipe:1',
      '-i',
      source.path,
      ...(source.kind === 'video' ? picture : ['-vn']),
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      '-ac',
      '2',
      '-movflags',
      '+faststart',
      join(directory, PREVIEW_FILES.video),
    ],
    {
      onLine: (line) => {
        const [key, value] = line.split('=', 2);
        const seconds = Number(value) / MICROSECONDS_PER_SECOND;

        if (key === 'out_time_us' && seconds > 0) {
          onProgress?.(Math.min(1, seconds / toSeconds(source.frames!, rate)));
        }
      },
    },
  );
}

/**
 * writes one small picture for each second into a single file
 * @param source source to draw
 * @param config how to write it
 */
async function writeStrip(
  source: Omit<Source, 'id'>,
  config: PreviewConfig,
): Promise<void> {
  const { ffmpeg, directory, rate } = config;
  const seconds = Math.ceil(toSeconds(source.frames!, rate));

  await runTool(ffmpeg, [
    '-y',
    '-nostdin',
    '-i',
    source.path,
    '-an',
    '-vf',
    [
      'fps=1:start_time=0:round=up',
      ...(source.isHdr ? TONE_MAPPING : []),
      `scale=-2:${STRIP_HEIGHT}`,
      `tile=${STRIP_COLUMNS}x${Math.ceil(seconds / STRIP_COLUMNS)}`,
    ].join(','),
    '-frames:v',
    '1',
    '-q:v',
    '5',
    join(directory, PREVIEW_FILES.strip),
  ]);
}

/**
 * writes the loudness of a source
 * @param source source to measure
 * @param config how to write it
 */
async function writeLevels(
  source: Omit<Source, 'id'>,
  config: PreviewConfig,
): Promise<void> {
  const { ffmpeg, directory } = config;
  const { stdout } = await runTool(ffmpeg, [
    '-nostdin',
    '-i',
    source.path,
    '-vn',
    '-ac',
    '1',
    '-ar',
    String(LEVEL_SAMPLE_RATE),
    '-f',
    's16le',
    '-',
  ]);

  await writeFile(join(directory, PREVIEW_FILES.levels), measureLevels(stdout));
}

/**
 * measures the peak of each hundredth of a second
 * @param sound samples of 16 bits
 * @returns levels in decibels, spread over the values of a byte
 */
function measureLevels(sound: Buffer): Uint8Array {
  const step = LEVEL_SAMPLE_RATE / LEVELS_PER_SECOND;
  const count = Math.floor(sound.length / SAMPLE_BYTES);
  const levels = new Uint8Array(Math.ceil(count / step));

  for (let index = 0; index < levels.length; index++) {
    const end = Math.min((index + 1) * step, count);
    let peak = 0;

    for (let sample = index * step; sample < end; sample++) {
      peak = Math.max(peak, Math.abs(sound.readInt16LE(sample * SAMPLE_BYTES)));
    }

    const decibels = DECIBELS_PER_DECADE * Math.log10(peak / SAMPLE_MAX);

    levels[index] = Math.round(
      Math.max(0, 1 - decibels / QUIETEST) * LEVEL_MAX,
    );
  }

  return levels;
}
