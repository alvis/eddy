import { getPreviewUrl, PREVIEW_FILES, STRIP_COLUMNS } from '#bridge';
import { toSeconds } from '#film';

import type { FrameRate, Source } from '#film';

/** shares of the colors in how bright the eye sees them */
const RED = 0.21;
const GREEN = 0.72;
const BLUE = 0.07;

const WHITE = 255;

/**
 * measures how bright a recording is at one moment
 * @param source recording
 * @param frame frame of the recording
 * @param rate frame rate of the film
 * @returns brightness between 0 and 1, nothing without a picture
 */
export async function measureLight(
  source: Source,
  frame: number,
  rate: FrameRate,
): Promise<number | undefined> {
  const { key, kind, size } = source;

  if (kind !== 'video' || !size) {
    return undefined;
  }

  const strip = new Image();

  strip.crossOrigin = 'anonymous';
  strip.src = getPreviewUrl(key, PREVIEW_FILES.strip);

  try {
    await strip.decode();
  } catch {
    // only a hint is missing then
    return undefined;
  }

  const second = Math.floor(toSeconds(frame, rate));
  const width = strip.naturalWidth / STRIP_COLUMNS;
  const height = (width * size.height) / size.width;
  const canvas = new OffscreenCanvas(1, 1);
  const context = canvas.getContext('2d')!;

  context.imageSmoothingQuality = 'high';
  context.drawImage(
    strip,
    (second % STRIP_COLUMNS) * width,
    Math.floor(second / STRIP_COLUMNS) * height,
    width,
    height,
    0,
    0,
    1,
    1,
  );

  const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data;

  return (red * RED + green * GREEN + blue * BLUE) / WHITE;
}
