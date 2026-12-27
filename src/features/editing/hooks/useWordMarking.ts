import { findMarkedSpan, findWord, useSessionStore } from '#session';

import { useDrag } from './useDrag';

import type { KeyboardEvent, PointerEvent } from 'react';

import type { SessionStore } from '#session';
import type { ScriptWord } from '#speech';

/** ways to mark words of the script */
export interface WordMarking {
  onPointerDown: (event: PointerEvent) => void;
  onKeyDown: (event: KeyboardEvent) => void;
}

/** script that is marked, in the film it belongs to */
interface Marker {
  store: SessionStore;
  words: ScriptWord[];
}

/**
 * lets the person mark words with the pointer and the arrow keys
 * @param words all words of the script
 * @param onToggle cuts the marked words, or brings them back when they are cut
 * @returns handlers for the element that holds the words
 */
export function useWordMarking(
  words: ScriptWord[],
  onToggle: () => void,
): WordMarking {
  const store = useSessionStore();
  const startDrag = useDrag();
  const marker = { store, words };

  return {
    onPointerDown: (event) => {
      const position = findPosition(event.target as Element);

      if (position === undefined) {
        store.getState().mark();

        return;
      }

      markTo(marker, position, event.shiftKey);
      startDrag(event, {
        onMove: (_, { clientX, clientY }) => {
          const reached = findPosition(
            document.elementFromPoint(clientX, clientY),
          );

          if (reached !== undefined) {
            markTo(marker, reached, true);
          }
        },
      });
    },
    onKeyDown: (event) => {
      const { marking, mark } = store.getState();
      const { key, shiftKey, metaKey, ctrlKey } = event;
      const command = {
        ArrowLeft: () => {
          step(marker, -1, shiftKey);
        },
        ArrowRight: () => {
          step(marker, 1, shiftKey);
        },
        Backspace: onToggle,
        Delete: onToggle,
        Escape: () => {
          mark();
        },
      }[key];

      if (!command || !findMarkedSpan(words, marking) || metaKey || ctrlKey) {
        return;
      }

      // the same keys mean something else for the timeline
      event.stopPropagation();
      event.preventDefault();
      command();
    },
  };
}

/**
 * marks a word, and shows it when nothing else is marked
 * @param marker script that is marked
 * @param position word that is reached
 * @param isExtended whether everything from the first marked word on is marked
 */
function markTo(marker: Marker, position: number, isExtended: boolean): void {
  const { store, words } = marker;
  const { mark, marking, seek } = store.getState();
  const { source, index, clip, frame } = words[position]!;
  const focus = { source, index, clip };

  mark({ focus, anchor: isExtended && marking ? marking.anchor : focus });

  if (!isExtended && frame !== undefined) {
    seek(frame);
  }
}

/**
 * moves the marking by one word
 * @param marker script that is marked
 * @param distance 1 for the next word, -1 for the one before
 * @param isExtended whether the marking grows instead of moving
 */
function step(marker: Marker, distance: -1 | 1, isExtended: boolean): void {
  const { store, words } = marker;
  const marking = store.getState().marking!;
  const span = findMarkedSpan(words, marking)!;
  // without Shift, an arrow leaves the marked words at their edge
  const edge = distance < 0 ? span.first : span.last;
  const from = isExtended ? findWord(words, marking.focus) : edge;

  markTo(
    marker,
    Math.max(0, Math.min(from + distance, words.length - 1)),
    isExtended,
  );
}

/**
 * finds the word an element shows
 * @param target element under the pointer
 * @returns position in the script, or nothing beside the words
 */
function findPosition(target: Element | null): number | undefined {
  const word = target?.closest<HTMLElement>('[data-word]');

  return word ? Number(word.dataset.word) : undefined;
}
