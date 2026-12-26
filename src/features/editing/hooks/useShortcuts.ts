import { useEffect } from 'react';

import {
  splitAtPlayhead,
  removeSelection,
  stepToCut,
} from '../stores/commands';
import { getLayout } from '../stores/layouts';
import { selectFilm } from '../stores/state';

import { useEditingStore } from './useEditing';

import type { EditingStore } from '../stores/state';

/** frames that an arrow key moves together with Shift */
const LARGE_STEP = 10;

/** factor of one step closer or further away */
const SCALE_STEP = 1.4;

/** fields where a key writes something */
const WRITING = 'input:not([type="range"]), textarea, [contenteditable]';

/** lets the person edit with the keyboard */
export function useShortcuts(): void {
  const store = useEditingStore();

  useEffect(() => {
    // a clicked button keeps the focus, yet Space is meant to play the film then
    let clicked: Element | null = null;

    const point = (event: PointerEvent): void => {
      clicked = (event.target as Element).closest('button');
    };

    const press = (event: KeyboardEvent): void => {
      if (event.key === 'Tab') {
        clicked = null;
      }

      const target = event.target as Element;
      const button = target.closest('button');
      const isOnButton = button && button !== clicked && event.key === ' ';
      const isOnSlider =
        target.matches('input') && event.key.startsWith('Arrow');

      if (target.closest(WRITING) || isOnButton || isOnSlider) {
        return;
      }

      const command = findCommand(store, event);

      if (!command) {
        return;
      }

      event.preventDefault();
      command();
    };

    document.addEventListener('pointerdown', point);
    document.addEventListener('keydown', press);

    return () => {
      document.removeEventListener('pointerdown', point);
      document.removeEventListener('keydown', press);
    };
  }, [store]);
}

/**
 * finds what a key does
 * @param store store of the open film
 * @param event key that was pressed
 * @returns command, or nothing when the key has none
 */
function findCommand(
  store: EditingStore,
  event: KeyboardEvent,
): (() => void) | undefined {
  const { key, shiftKey, metaKey, ctrlKey } = event;
  const { undo, redo } = store.getState();

  if (metaKey || ctrlKey) {
    return key.toLowerCase() === 'z' ? (shiftKey ? redo : undo) : undefined;
  }

  return {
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
  store: EditingStore,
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
function createEditCommands(store: EditingStore): Record<string, () => void> {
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
