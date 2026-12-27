import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { PREVIEW_FILES } from '#bridge';
import { runTool } from '#media';

import type { Footage } from '#bridge';
import type { PictureSheet } from '#services';

import type { TimeSpan } from './sound';

/** frames in one row and in one column of a sheet */
const SHEET_COLUMNS = 3;
const SHEET_ROWS = 3;

/** size of one frame on a sheet, large enough to read the headings of a screen */
const FRAME_WIDTH = 640;

/** seconds between two frames, short enough to see every step on a screen */
const FRAME_DISTANCE = 3;

/** quality of the pictures for ffmpeg, from 2 for the best to 31 */
const JPEG_QUALITY = 4;

/**
 * shows a source to a model, which can only look at pictures
 * @param footage source to look at
 * @param span part to look at
 * @param options where its preview files are, and how to read them
 * @param options.preview folder with the preview files of the source
 * @param options.ffmpeg path or name of ffmpeg
 * @param options.signal stops making the pictures
 * @returns sheets in order of time, none for a sound
 */
export async function showFootage(
  footage: Footage,
  span: TimeSpan,
  options: { preview: string; ffmpeg: string; signal?: AbortSignal },
): Promise<PictureSheet[]> {
  const { preview } = options;

  return {
    video: async () =>
      makeSheets(join(preview, PREVIEW_FILES.video), span, options),
    image: async () => [
      { jpeg: await readFile(join(preview, PREVIEW_FILES.still)), times: [0] },
    ],
    audio: async () => [],
  }[footage.kind]();
}

/**
 * puts frames of a video on sheets
 * @param path video to look at
 * @param span part to look at
 * @param options how to make them
 * @param options.ffmpeg path or name of ffmpeg
 * @param options.signal stops making them
 * @returns sheets in order of time
 */
async function makeSheets(
  path: string,
  span: TimeSpan,
  options: { ffmpeg: string; signal?: AbortSignal },
): Promise<PictureSheet[]> {
  const { ffmpeg, signal } = options;
  const perSheet = SHEET_COLUMNS * SHEET_ROWS;
  // short parts are looked at more closely, with one sheet at least
  const distance = Math.min(FRAME_DISTANCE, (span.end - span.start) / perSheet);
  const times = Array.from(
    { length: Math.max(1, Math.floor((span.end - span.start) / distance)) },
    (_, index) => Number((span.start + index * distance).toFixed(1)),
  );
  const starts = times.filter((_, index) => index % perSheet === 0);

  return Promise.all(
    starts.map(async (start, index) => {
      const { stdout } = await runTool(
        ffmpeg,
        [
          '-nostdin',
          '-ss',
          String(start),
          '-t',
          String(distance * perSheet),
          '-i',
          path,
          '-an',
          '-vf',
          [
            `fps=${1 / distance}:start_time=0:round=near`,
            `scale=${FRAME_WIDTH}:-2`,
            `tile=${SHEET_COLUMNS}x${SHEET_ROWS}`,
          ].join(','),
          '-frames:v',
          '1',
          '-q:v',
          String(JPEG_QUALITY),
          '-f',
          'image2pipe',
          '-c:v',
          'mjpeg',
          '-',
        ],
        { signal },
      );

      return {
        jpeg: stdout,
        times: times.slice(index * perSheet, (index + 1) * perSheet),
      };
    }),
  );
}
