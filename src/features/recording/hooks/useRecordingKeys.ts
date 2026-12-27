import { useKeys } from '#components/hooks/useKeys';
import { selectFilm, useSessionStore } from '#session';

import { findLine } from '../prompter/script';
import { useRecordingStore } from '../stores/use-recording';

import type { SessionStore } from '#session';

import type { RecordingStore } from '../stores/state';

/** words that an arrow key moves the text */
const WORDS = 3;

/** lets the person record without looking away from the lens */
export function useRecordingKeys(): void {
  const session = useSessionStore();
  const desk = useRecordingStore();

  useKeys(({ key, metaKey, ctrlKey, repeat }) =>
    metaKey || ctrlKey || (repeat && key === ' ')
      ? undefined
      : listCommands(session, desk)[key],
  );
}

/**
 * lists what the keys do
 * @param session store of the open film
 * @param desk store of the recording desk
 * @returns commands by key
 */
function listCommands(
  session: SessionStore,
  desk: RecordingStore,
): Record<string, () => void> {
  const { phase, press, keep, cancel, move, editLine } = desk.getState();
  const step = (direction: -1 | 1): void => {
    if (phase === 'read') {
      move(direction * WORDS);
    } else {
      stepToLine(session, desk, direction);
    }
  };
  const back = (): void => {
    step(-1);
  };
  const on = (): void => {
    step(1);
  };

  return {
    ' ': () => void press(),
    'Enter': () => void keep(),
    'Escape': () => void cancel(),
    'ArrowUp': back,
    'ArrowLeft': back,
    'ArrowDown': on,
    'ArrowRight': on,
    'e': () => {
      editLine(
        findLine(selectFilm(session.getState()), session.getState().line)?.id,
      );
    },
  };
}

/**
 * chooses the line before or after the current one
 * @param session store of the open film
 * @param desk store of the recording desk
 * @param direction 1 for the next line and -1 for the one before
 */
function stepToLine(
  session: SessionStore,
  desk: RecordingStore,
  direction: -1 | 1,
): void {
  const { history, line } = session.getState();
  const { lines } = history.film;
  const current = findLine(history.film, line);
  const next = current && lines[lines.indexOf(current) + direction];

  if (next) {
    void desk.getState().chooseLine(next.id);
  }
}
