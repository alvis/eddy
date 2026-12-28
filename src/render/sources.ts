import { toSeconds } from '#film';
import { TONE_MAPPING } from '#media';

import type { FrameRate, Source, Span } from '#film';

import type { FilterGraph } from './graph';

/** source opened at the first frame that is needed */
export interface OpenedSource {
  input: number;
  /** position of the first read frame in the source, in seconds */
  from: number;
  /** frames missing before the source begins */
  missing: number;
}

/** digits of a time in seconds that ffmpeg reads */
export const MICROSECONDS = 6;

/** width and height in pixels */
type PictureSize = NonNullable<Source['size']>;

/** extra time read after the last frame, for sources with uneven frames */
const READ_MARGIN = 1;

/** share of a frame to start early, so rounding never skips the first one */
const SEEK_MARGIN = 0.25;

/**
 * opens a source at a frame
 * @param graph graph that reads it
 * @param source source to open
 * @param range what to read
 * @param range.frames source frames needed, which may begin before the source
 * @param range.rate frame rate of the film
 * @returns input number and where reading begins
 */
export function openSource(
  graph: FilterGraph,
  source: Source,
  range: { frames: Span; rate: FrameRate },
): OpenedSource {
  const { frames, rate } = range;
  const speed = formatRate(rate);

  if (source.kind === 'image') {
    const input = graph.addInput(source.path, [
      '-loop',
      '1',
      '-framerate',
      speed,
    ]);

    return { input, from: 0, missing: 0 };
  }

  const first = Math.max(0, frames.start);
  const from = first === 0 ? 0 : toSeconds(first - SEEK_MARGIN, rate);
  const duration = toSeconds(frames.end - first, rate) + READ_MARGIN;
  const input = graph.addInput(source.path, [
    '-ss',
    from.toFixed(MICROSECONDS),
    '-t',
    duration.toFixed(MICROSECONDS),
  ]);

  return { input, from, missing: first - frames.start };
}

/**
 * lists the filters that bring a picture to the rate and size of a box
 * @param source file the picture comes from
 * @param target what is needed
 * @param target.missing frames to repeat before the first one
 * @param target.frames exact number of frames
 * @param target.rate frame rate of the film
 * @param target.size box to fill, in pixels
 * @returns filters in order
 */
export function fitPicture(
  source: Source,
  target: {
    missing: number;
    frames: number;
    rate: FrameRate;
    size: PictureSize;
  },
): string[] {
  const { missing, frames, rate, size } = target;

  return [
    `fps=${formatRate(rate)}:start_time=0`,
    // holds the first and last picture where the source has no more frames
    `tpad=start=${missing}:start_mode=clone:stop=-1:stop_mode=clone`,
    `trim=end_frame=${frames}`,
    'setpts=PTS-STARTPTS',
    ...(source.isHdr ? TONE_MAPPING : []),
    ...fillBox(size),
    'format=yuv420p',
  ];
}

/**
 * lists the filters that fill a box without distortion
 * @param size what the picture has to cover, in pixels
 * @returns filters in order
 */
export function fillBox(size: PictureSize): string[] {
  const { width, height } = size;

  return [
    `scale=${width}:${height}:force_original_aspect_ratio=increase:flags=bicubic`,
    `crop=${width}:${height}`,
    'setsar=1',
  ];
}

/**
 * writes a frame rate the way ffmpeg reads it
 * @param rate frame rate of the film
 * @returns fraction such as `30000/1001`
 */
export function formatRate(rate: FrameRate): string {
  return `${rate.num}/${rate.den}`;
}
