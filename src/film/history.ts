import type { Film } from './types';

/** who made a change */
export type Author = 'you' | 'eddy';

/** change that can be taken back */
export interface Step {
  /** what was done, in a few words */
  label: string;
  author: Author;
  /** suggestion of Eddy that was accepted with it */
  suggestion?: string;
  /** film before the change */
  before: Film;
  /** film after the change */
  after: Film;
}

/** film with everything that can be undone and redone */
export interface History {
  film: Film;
  /** changes made, latest last */
  done: Step[];
  /** changes taken back, latest last */
  undone: Step[];
}

/**
 * starts a history with nothing to undo
 * @param film film as it was opened
 * @returns history of the film
 */
export function startHistory(film: Film): History {
  return { film, done: [], undone: [] };
}

/**
 * adds a change to the history
 * @param history history so far
 * @param after film after the change
 * @param step what was done and by whom
 * @returns history with the change, or the same one when nothing changed
 */
export function recordStep(
  history: History,
  after: Film,
  step: Pick<Step, 'author' | 'label' | 'suggestion'>,
): History {
  if (after === history.film) {
    return history;
  }

  return {
    film: after,
    done: [...history.done, { ...step, before: history.film, after }],
    undone: [],
  };
}

/**
 * takes the latest change back
 * @param history history so far
 * @returns history without the change
 */
export function undo(history: History): History {
  const step = history.done.at(-1);

  return step
    ? {
        film: step.before,
        done: history.done.slice(0, -1),
        undone: [...history.undone, step],
      }
    : history;
}

/**
 * makes the change again that was taken back last
 * @param history history so far
 * @returns history with the change
 */
export function redo(history: History): History {
  const step = history.undone.at(-1);

  return step
    ? {
        film: step.after,
        done: [...history.done, step],
        undone: history.undone.slice(0, -1),
      }
    : history;
}
