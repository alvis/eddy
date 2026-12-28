import { useEffect, useRef } from 'react';

import { LEVEL_MAX } from '#bridge';
import { clamp, LEVELS_PER_SECOND, toSeconds } from '#film';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { FrameRate, Span } from '#film';

/** loudness of a source along a part of the timeline */
export type WaveformProps = Omit<
  ComponentPropsWithoutRef<'canvas'>,
  'children'
> & {
  levels: Uint8Array;
  rate: FrameRate;
  /** first source frame of the part */
  first: number;
  /** size in pixels */
  width: number;
  height: number;
  /** pixels for one frame */
  pixelsPerFrame: number;
  /** part in pixels that is on the screen */
  visible: Span;
};

/** width of a bar with the gap after it, in pixels */
const BAR_STEP = 3;
const BAR_WIDTH = 2;

/** level below which nothing is drawn, so quiet rooms look quiet */
const FLOOR = 0.4;

/** curve that sets loud words apart from soft ones */
const CONTRAST = 1.8;

/**
 * draws the loudness, only where it is on the screen
 * @param props props of the component
 * @param props.levels loudness of the source
 * @param props.rate frame rate of the film
 * @param props.first first source frame of the part
 * @param props.width width in pixels
 * @param props.height height in pixels
 * @param props.pixelsPerFrame width of one frame
 * @param props.visible part in pixels that is on the screen
 * @returns rendered element
 */
export const Waveform: FC<WaveformProps> = ({
  levels,
  rate,
  first,
  width,
  height,
  pixelsPerFrame,
  visible,
  ...canvasProps
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const left = Math.max(0, visible.start);
  const shown = Math.max(0, Math.min(visible.end, width) - left);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const context = canvas.getContext('2d')!;
    const density = window.devicePixelRatio;
    const levelsPerPixel =
      (toSeconds(1, rate) * LEVELS_PER_SECOND) / pixelsPerFrame;
    const offset = toSeconds(first, rate) * LEVELS_PER_SECOND;

    canvas.width = Math.round(shown * density);
    canvas.height = Math.round(height * density);
    context.scale(density, density);
    context.fillStyle = getComputedStyle(canvas).color;

    for (let x = 0; x < shown; x += BAR_STEP) {
      const start = Math.floor(offset + (left + x) * levelsPerPixel);
      const end = Math.ceil(start + BAR_STEP * levelsPerPixel);
      const peak = Math.max(0, ...levels.subarray(start, end)) / LEVEL_MAX;
      const share = clamp((peak - FLOOR) / (1 - FLOOR)) ** CONTRAST;
      const size = Math.max(1, share * height);

      context.fillRect(x, (height - size) / 2, BAR_WIDTH, size);
    }
  }, [levels, rate, first, height, pixelsPerFrame, left, shown]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="absolute inset-y-0"
      style={{ left, width: shown, height }}
      {...canvasProps}
    />
  );
};
