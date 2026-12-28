import { createHash } from 'node:crypto';
import { stat } from 'node:fs/promises';
import { basename } from 'node:path';

import { z } from 'zod';

import { toFrames } from '#film';

import { runTool } from './tool';

import type { FrameRate, Source } from '#film';

/** characters of a fingerprint, enough to tell all files of one person apart */
const KEY_LENGTH = 16;

/** transfer curves of high dynamic range */
const HDR_TRANSFERS = new Set(['arib-std-b67', 'smpte2084']);

/** a quarter turn swaps width and height */
const QUARTER_TURN = 90;

const streamSchema = z.object({
  codec_type: z.string(),
  width: z.number().optional(),
  height: z.number().optional(),
  color_transfer: z.string().optional(),
  disposition: z.object({ attached_pic: z.number() }).optional(),
  side_data_list: z
    .array(z.object({ rotation: z.number().optional() }))
    .optional(),
});

const probeSchema = z.object({
  streams: z.array(streamSchema),
  format: z.object({
    format_name: z.string(),
    duration: z.coerce.number().optional(),
  }),
});

type Stream = z.infer<typeof streamSchema>;

/**
 * reads what a file holds
 * @param path file to look at
 * @param config how to read it
 * @param config.ffprobe path or name of ffprobe
 * @param config.rate frame rate of the film
 * @returns source for the film, still without an id
 * @throws {Error} when the file holds neither picture nor sound
 */
export async function readFootage(
  path: string,
  config: { ffprobe: string; rate: FrameRate },
): Promise<Omit<Source, 'id'>> {
  const { ffprobe, rate } = config;
  const { stdout } = await runTool(ffprobe, [
    '-v',
    'error',
    '-of',
    'json',
    '-show_format',
    '-show_streams',
    path,
  ]);
  const { streams, format } = probeSchema.parse(JSON.parse(stdout.toString()));
  const hasSound = streams.some((stream) => stream.codec_type === 'audio');
  // music files carry their cover as a picture
  const picture = streams.find(
    (stream) =>
      stream.codec_type === 'video' && !stream.disposition?.attached_pic,
  );

  if (!picture && !hasSound) {
    throw new Error(`${basename(path)} has no picture and no sound`);
  }

  const isImage = /image2|_pipe/.test(format.format_name);
  const frames = toFrames(format.duration ?? 0, rate);

  return {
    key: await fingerprint(path, rate),
    name: basename(path),
    path,
    kind: isImage ? 'image' : picture ? 'video' : 'audio',
    frames: isImage ? undefined : Math.max(1, frames),
    size: picture && getUprightSize(picture),
    hasSound,
    isHdr: HDR_TRANSFERS.has(picture?.color_transfer ?? '') || undefined,
  };
}

/**
 * makes a name for a file that changes when the file changes
 * @param path file to name
 * @param rate frame rate its preview is made for
 * @returns short hash
 */
async function fingerprint(path: string, rate: FrameRate): Promise<string> {
  const { size, mtimeMs } = await stat(path);

  return createHash('sha256')
    .update(JSON.stringify([path, size, mtimeMs, rate.num, rate.den]))
    .digest('hex')
    .slice(0, KEY_LENGTH);
}

/**
 * works out the size of a picture after a phone turned it
 * @param stream picture stream of the file
 * @returns width and height as people see them
 */
function getUprightSize(stream: Stream): Source['size'] {
  const { width = 1, height = 1, side_data_list: sideData = [] } = stream;
  const rotation = sideData.find((data) => data.rotation)?.rotation ?? 0;

  return (Math.abs(rotation) / QUARTER_TURN) % 2 === 1
    ? { width: height, height: width }
    : { width, height };
}
