import { useEffect, useRef } from 'react';

import { useEditing } from '../hooks/useEditing';
import { HEADER_WIDTH } from '../timeline/lanes';

import type { ComponentPropsWithoutRef, FC, RefObject } from 'react';

/** line at the current position */
export type PlayheadProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children'
> & {
  /** pixels for one frame */
  pixelsPerFrame: number;
  /** element that scrolls, which follows the line */
  scrollerRef: RefObject<HTMLDivElement | null>;
};

/** space in pixels that stays between the line and the edge */
const MARGIN = 40;

/**
 * shows the current position and keeps it on the screen
 * @param props props of the component
 * @param props.pixelsPerFrame width of one frame
 * @param props.scrollerRef element that scrolls
 * @returns rendered element
 */
export const Playhead: FC<PlayheadProps> = ({
  pixelsPerFrame,
  scrollerRef,
  ...divProps
}) => {
  const frame = useEditing((state) => state.frame);
  const isPlaying = useEditing((state) => state.isPlaying);
  const left = frame * pixelsPerFrame;
  const scaleRef = useRef(pixelsPerFrame);

  useEffect(() => {
    const scroller = scrollerRef.current!;

    if (scaleRef.current !== pixelsPerFrame) {
      // the line stays where it is while the timeline grows around it
      scroller.scrollLeft += left - (left * scaleRef.current) / pixelsPerFrame;
      scaleRef.current = pixelsPerFrame;
    }

    const width = scroller.clientWidth - HEADER_WIDTH;
    const isBefore = left < scroller.scrollLeft;
    const isAfter = left > scroller.scrollLeft + width - (isPlaying ? 0 : 1);

    if (isBefore || isAfter) {
      scroller.scrollLeft =
        isAfter && !isPlaying ? left - width + MARGIN : left - MARGIN;
    }
  }, [left, isPlaying, pixelsPerFrame, scrollerRef]);

  return (
    <div
      className="
        pointer-events-none absolute inset-y-0 z-30 w-0.5 -translate-x-1/2
        bg-white
      "
      style={{ left }}
      {...divProps}>
      <span
        className="
          sticky top-0 ml-[-5.5px] block h-3 w-[13px] rounded-t-[3px]
          rounded-b-[6px] bg-white
        "
      />
    </div>
  );
};
