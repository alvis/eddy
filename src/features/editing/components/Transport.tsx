import { Icon } from '#components/primitives/Icon';
import { IconButton } from '#components/primitives/IconButton';
import { formatTime } from '#film';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { FrameRate } from '#film';

/** controls below the picture */
export type TransportProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children'
> & {
  frame: number;
  /** length of the film in frames */
  frames: number;
  rate: FrameRate;
  isPlaying: boolean;
  onToggle: () => void;
  /** receives 1 for the next cut and -1 for the one before */
  onStep: (direction: -1 | 1) => void;
};

/**
 * shows the time and plays the film
 * @param props props of the component
 * @param props.frame position of the playhead
 * @param props.frames length of the film
 * @param props.rate frame rate of the film
 * @param props.isPlaying whether the film moves
 * @param props.onToggle plays or pauses
 * @param props.onStep goes to another cut
 * @returns rendered element
 */
export const Transport: FC<TransportProps> = ({
  frame,
  frames,
  rate,
  isPlaying,
  onToggle,
  onStep,
  ...divProps
}) => (
  <div
    className="
      grid h-[42px] flex-none grid-cols-[1fr_auto_1fr] items-center px-4
    "
    {...divProps}>
    <span aria-label="Position" className="font-semibold" role="timer">
      {formatTime(frame, rate)}
    </span>
    <div className="flex items-center gap-2">
      <IconButton
        icon="previous"
        label="Previous cut"
        onClick={() => {
          onStep(-1);
        }}
      />
      <button
        aria-label={isPlaying ? 'Pause' : 'Play'}
        className="
          flex h-[30px] w-[38px] items-center justify-center rounded-[15px]
          bg-ink text-ground
          disabled:opacity-40
        "
        disabled={frames === 0}
        type="button"
        onClick={onToggle}>
        <Icon name={isPlaying ? 'pause' : 'play'} size={18} />
      </button>
      <IconButton
        icon="next"
        label="Next cut"
        onClick={() => {
          onStep(1);
        }}
      />
    </div>
    <span className="text-right text-dim">{formatTime(frames, rate)}</span>
  </div>
);
