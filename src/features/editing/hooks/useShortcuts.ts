import { useKeys } from '#components/hooks/useKeys';

import {
  splitAtPlayhead,
  removeSelection,
  stepToCut,
  getLayout,
  selectFilm,
  useSessionStore,
} from '#session';

import type { SessionStore } from '#session';

/** frames that an arrow key moves together with Shift */
const LARGE_STEP = 10;

/** factor of one step closer or further away */
const SCALE_STEP = 1.4;

/** lets the person edit with the keyboard */
export function useShortcuts(): void {
  const store = useSessionStore();

  useKeys((event) => findCommand(store, event));
}

/**
 * finds what a key does
 * @param store store of the open film
 * @param event key that was pressed
 * @returns command, or nothing when the key has none
 */
function findCommand(
  store: SessionStore,
  event: KeyboardEvent,
): (() => void) | undefined {
  const { key, shiftKey, metaKey, ctrlKey } = event;

  return metaKey || ctrlKey
    ? undefined
    : {
        ...createMoveCommands(store, shiftKey ? LARGE_STEP : 1),
        ...createEditCommands(store),
      }[key];
}

/**
 * lists the keys that move through the film
 * @param store store of the open film
 * @param step frames that an arrow key moves
 * @returns commands by key
 */
function createMoveCommands(
  store: SessionStore,
  step: number,
): Record<string, () => void> {
  const state = store.getState();
  const { frame, isPlaying, seek, setPlaying } = state;

  return {
    ' ': () => {
      setPlaying(!isPlaying);
    },
    'ArrowLeft': () => {
      seek(frame - step);
    },
    'ArrowRight': () => {
      seek(frame + step);
    },
    'ArrowUp': () => {
      stepToCut(store, -1);
    },
    'ArrowDown': () => {
      stepToCut(store, 1);
    },
    'Home': () => {
      seek(0);
    },
    'End': () => {
      seek(getLayout(selectFilm(state)).frames);
    },
  };
}

/**
 * lists the keys that change the film or its size on the screen
 * @param store store of the open film
 * @returns commands by key
 */
function createEditCommands(store: SessionStore): Record<string, () => void> {
  const { scale, select, setScale } = store.getState();

  const remove = (): void => {
    removeSelection(store);
  };

  const grow = (): void => {
    setScale(scale * SCALE_STEP);
  };

  return {
    'Backspace': remove,
    'Delete': remove,
    'Escape': () => {
      select();
    },
    's': () => {
      splitAtPlayhead(store);
    },
    '+': grow,
    '=': grow,
    '-': () => {
      setScale(scale / SCALE_STEP);
    },
  };
}
