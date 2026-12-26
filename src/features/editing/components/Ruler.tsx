import { formatTime, toFrames, toSeconds } from '#film';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { FrameRate, Span } from '#film';

/** times along the timeline */
export type RulerProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'> & {
  rate: FrameRate;
  /** pixels for one frame */
  pixelsPerFrame: number;
  /** part in pixels that is on the screen */
  visible: Span;
};

/** distances between two times that are easy to read, in seconds */
const STEPS = Object.values({
  halfSecond: 0.5,
  second: 1,
  twoSeconds: 2,
  fiveSeconds: 5,
  tenSeconds: 10,
  quarterMinute: 15,
  halfMinute: 30,
  minute: 60,
  twoMinutes: 120,
  fiveMinutes: 300,
  tenMinutes: 600,
});

/** pixels a time needs, so two never touch */
const MIN_DISTANCE = 64;

/**
 * shows the times along the timeline
 * @param props props of the component
 * @param props.rate frame rate of the film
 * @param props.pixelsPerFrame width of one frame
 * @param props.visible part in pixels that is on the screen
 * @returns rendered element
 */
export const Ruler: FC<RulerProps> = ({
  rate,
  pixelsPerFrame,
  visible,
  ...divProps
}) => {
  const pixelsPerSecond = pixelsPerFrame / toSeconds(1, rate);
  const step =
    STEPS.find((seconds) => seconds * pixelsPerSecond >= MIN_DISTANCE) ??
    STEPS.at(-1)!;
  const distance = step * pixelsPerSecond;
  const from = Math.floor(visible.start / distance);
  const count = Math.ceil((visible.end - visible.start) / distance) + 1;

  return (
    <div aria-hidden="true" className="absolute inset-0" {...divProps}>
      {Array.from({ length: count }, (_, index) => from + index).map(
        (position) => (
          <span
            key={position}
            className="
              absolute top-0 h-full border-l border-edge pl-1.5 text-[11px]
              leading-[26px] text-faint
            "
            style={{ left: position * distance }}>
            {formatTime(toFrames(position * step, rate), rate).replace(
              step < 1 ? '' : /\.\d+$/,
              '',
            )}
          </span>
        ),
      )}
    </div>
  );
};
