import { useCallback, useEffect, useRef, useState } from 'react';

import type { RefObject } from 'react';

import type { Span } from '#film';

/** pixels that are drawn at once, so scrolling rarely draws anything */
const PAGE = 512;

/**
 * follows which part of a wide element is on the screen
 * @returns ref for the element that scrolls, and its visible part in pixels
 */
export function useVisibleSpan(): {
  scrollerRef: RefObject<HTMLDivElement | null>;
  visible: Span;
} {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState({ start: 0, end: PAGE });

  const measure = useCallback((): void => {
    const { scrollLeft, clientWidth } = scrollerRef.current!;
    const start = Math.floor(scrollLeft / PAGE) * PAGE;
    const end = Math.ceil((scrollLeft + clientWidth) / PAGE) * PAGE;

    setVisible((before) =>
      before.start === start && before.end === end ? before : { start, end },
    );
  }, []);

  useEffect(() => {
    const scroller = scrollerRef.current!;
    const observer = new ResizeObserver(measure);

    observer.observe(scroller);
    scroller.addEventListener('scroll', measure);

    return () => {
      observer.disconnect();
      scroller.removeEventListener('scroll', measure);
    };
  }, [measure]);

  return { scrollerRef, visible };
}
