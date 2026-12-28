import { getPreviewUrl, PREVIEW_FILES, STRIP_COLUMNS } from '#bridge';
import { toSeconds } from '#film';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { FrameRate, Source, Span } from '#film';

/** pictures of a source along a part of the timeline */
export type ThumbnailsProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children'
> & {
  source: Source;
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

const PERCENT = 100;

/**
 * shows one picture after the other, only where they are on the screen
 * @param props props of the component
 * @param props.source file that is shown
 * @param props.rate frame rate of the film
 * @param props.first first source frame of the part
 * @param props.width width in pixels
 * @param props.height height in pixels
 * @param props.pixelsPerFrame width of one frame
 * @param props.visible part in pixels that is on the screen
 * @returns rendered element
 */
export const Thumbnails: FC<ThumbnailsProps> = ({
  source,
  rate,
  first,
  width,
  height,
  pixelsPerFrame,
  visible,
  ...divProps
}) => {
  const { size = { width: 1, height: 1 }, frames = 1, key } = source;
  const isStill = source.kind === 'image';
  const slot = Math.max(1, (height * size.width) / size.height);
  const seconds = Math.ceil(toSeconds(frames, rate));
  const rows = Math.ceil(seconds / STRIP_COLUMNS);
  const from = Math.max(0, Math.floor(visible.start / slot));
  const to = Math.ceil(Math.min(visible.end, width) / slot);

  const url = getPreviewUrl(
    key,
    isStill ? PREVIEW_FILES.still : PREVIEW_FILES.strip,
  );

  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden"
      {...divProps}>
      {Array.from({ length: Math.max(0, to - from) }, (_, index) => {
        const position = from + index;
        const frame = first + (position * slot) / pixelsPerFrame;
        const second = Math.min(
          Math.floor(toSeconds(frame, rate)),
          seconds - 1,
        );
        const column = second % STRIP_COLUMNS;
        const row = Math.floor(second / STRIP_COLUMNS);

        return (
          <span
            key={position}
            className="absolute inset-y-0"
            style={{
              left: position * slot,
              width: slot,
              backgroundImage: `url(${url})`,
              backgroundSize: isStill
                ? 'cover'
                : `${STRIP_COLUMNS * PERCENT}% ${rows * PERCENT}%`,
              backgroundPosition: isStill
                ? 'center'
                : `${(column / (STRIP_COLUMNS - 1)) * PERCENT}% ${rows > 1 ? (row / (rows - 1)) * PERCENT : 0}%`,
            }}
          />
        );
      })}
    </div>
  );
};
