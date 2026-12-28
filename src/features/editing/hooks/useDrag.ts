import { useCallback, useEffect, useRef } from 'react';

import type { PointerEvent as ReactPointerEvent } from 'react';

/** what happens while something is dragged */
export interface DragHandlers {
  /** called with the distance in pixels from where it began */
  onMove: (distance: { x: number; y: number }, event: PointerEvent) => void;
  /** called at the end, `isKept` is false when it was canceled */
  onEnd?: (isKept: boolean) => void;
}

/** begins to follow the pointer, to be called when it goes down */
export type StartDrag = (
  event: ReactPointerEvent,
  handlers: DragHandlers,
) => void;

/** distance in pixels before a press becomes a drag */
const THRESHOLD = 3;

/**
 * follows the pointer from a press until it is released
 * @returns handler for the press
 */
export function useDrag(): StartDrag {
  const stopRef = useRef<() => void>(undefined);

  useEffect(() => () => stopRef.current?.(), []);

  return useCallback((event, handlers) => {
    if (event.button !== 0) {
      return;
    }

    event.stopPropagation();
    stopRef.current?.();
    stopRef.current = followPointer(event, handlers);
  }, []);
}

/**
 * listens to the pointer until it is released or Escape is pressed
 * @param start where the pointer went down
 * @param start.clientX distance from the left edge of the window
 * @param start.clientY distance from the top edge of the window
 * @param handlers what happens on the way
 * @returns way to cancel it
 */
function followPointer(
  start: Pick<ReactPointerEvent, 'clientX' | 'clientY'>,
  handlers: DragHandlers,
): () => void {
  const { clientX, clientY } = start;
  const listeners = new AbortController();
  const { signal } = listeners;
  let isDragging = false;

  const finish = (isKept: boolean): void => {
    if (!signal.aborted && isDragging) {
      handlers.onEnd?.(isKept);
    }

    listeners.abort();
  };

  const move = (event: PointerEvent): void => {
    const x = event.clientX - clientX;
    const y = event.clientY - clientY;

    if (Math.hypot(x, y) >= THRESHOLD) {
      isDragging = true;
    }

    if (isDragging) {
      handlers.onMove({ x, y }, event);
    }
  };

  const cancel = (): void => {
    finish(false);
  };

  document.addEventListener('pointermove', move, { signal });
  document.addEventListener('pointerup', () => finish(true), { signal });
  document.addEventListener('pointercancel', cancel, { signal });
  document.addEventListener(
    'keydown',
    ({ key }) => key === 'Escape' && cancel(),
    { signal },
  );

  return cancel;
}
