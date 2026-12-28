import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Loudness } from '../capture';

/** loudness of the last seconds */
export type SoundWaveProps = Omit<
  ComponentPropsWithoutRef<'svg'>,
  'children'
> & {
  /** from the oldest to the newest moment */
  moments: Loudness[];
  isRecording: boolean;
};

/** loudness of the lowest bar, in decibels */
const FLOOR = -60;

/** height of the drawing, on which every bar has its middle */
const HEIGHT = 100;

/** lowest bar that can be seen */
const SMALLEST = 2;

/** room for one bar and the gap after it */
const STEP = 2;

/**
 * draws the sound as it comes in, for recordings without a picture
 * @param props props of the component
 * @param props.moments loudness of the last seconds
 * @param props.isRecording whether it is written to a file
 * @returns rendered element
 */
export const SoundWave: FC<SoundWaveProps> = ({
  moments,
  isRecording,
  ...svgProps
}) => (
  <svg
    aria-label="Sound"
    className={`
      h-40 w-full px-10
      ${isRecording ? 'text-record' : 'text-edge'}
    `}
    preserveAspectRatio="none"
    role="img"
    viewBox={`0 0 ${Math.max(1, moments.length) * STEP} ${HEIGHT}`}
    {...svgProps}>
    <path
      d={moments.map(drawBar).join('')}
      stroke="currentColor"
      strokeWidth="1"
    />
  </svg>
);

/**
 * draws one moment as a line from its top to its bottom
 * @param loudness loudness of the moment
 * @param index position of the moment
 * @returns part of a path
 */
function drawBar(loudness: Loudness, index: number): string {
  const height = Math.max(SMALLEST, (1 - loudness / FLOOR) * HEIGHT);

  return `M${index * STEP + 1} ${(HEIGHT - height) / 2}v${height}`;
}
