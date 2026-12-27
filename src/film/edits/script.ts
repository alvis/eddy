import { createIds } from '../ids';

import type { Film } from '../types';

import type { EditOf } from './types';

/**
 * adds lines to the script
 * @param film film to change
 * @param edit lines and the position they go to, the end by default
 * @returns changed film
 */
export function addLines(film: Film, edit: EditOf<'addLines'>): Film {
  const { lines, index = film.lines.length } = edit;
  const ids = createIds(film, 'lines', 'line');
  const added = lines.map((line) => ({ ...line, id: ids.next().value }));

  return { ...film, lines: film.lines.toSpliced(index, 0, ...added) };
}

/**
 * changes the words of a line
 * @param film film to change
 * @param edit line and the values to replace
 * @returns changed film
 */
export function changeLine(film: Film, edit: EditOf<'changeLine'>): Film {
  return {
    ...film,
    lines: film.lines.map((line) =>
      line.id === edit.line ? { ...line, ...edit.change } : line,
    ),
  };
}

/**
 * moves a line in the script, its recordings stay where they are in the film
 * @param film film to change
 * @param edit line and its position after the move
 * @returns changed film
 */
export function moveLine(film: Film, edit: EditOf<'moveLine'>): Film {
  const moved = film.lines.filter(({ id }) => id === edit.line);
  const rest = film.lines.filter(({ id }) => id !== edit.line);

  return { ...film, lines: rest.toSpliced(edit.index, 0, ...moved) };
}

/**
 * takes a line out of the script, its recordings stay in the film as footage
 * @param film film to change
 * @param edit line to remove
 * @returns changed film
 */
export function removeLine(film: Film, edit: EditOf<'removeLine'>): Film {
  return {
    ...film,
    lines: film.lines.filter(({ id }) => id !== edit.line),
    takes: film.takes.filter(({ line }) => line !== edit.line),
  };
}

/**
 * notes that a line was recorded, with the words it had at that time
 * @param film film to change
 * @param edit take to add
 * @returns changed film
 */
export function addTake(film: Film, edit: EditOf<'addTake'>): Film {
  const id = createIds(film, 'takes', 'take').next().value;
  const text = film.lines.find((line) => line.id === edit.take.line)?.text;

  return { ...film, takes: [...film.takes, { text, ...edit.take, id }] };
}

/**
 * forgets a take, its file stays in the library
 * @param film film to change
 * @param edit take to remove
 * @returns changed film
 */
export function removeTake(film: Film, edit: EditOf<'removeTake'>): Film {
  return { ...film, takes: film.takes.filter(({ id }) => id !== edit.take) };
}
