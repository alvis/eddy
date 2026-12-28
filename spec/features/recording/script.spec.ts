import { describe, expect, it } from 'vitest';

import { applyEdits, createFilm } from '#film';

import {
  findLine,
  findNextLine,
  isInFilm,
  listReadLines,
  listWords,
  measurePace,
  nameTake,
} from '../../../src/features/recording/prompter/script';

import { film } from './fixtures';

import type { Film } from '#film';

const empty = createFilm('Empty');
const [first, second, third] = film.lines;

const removeClips = (from: Film): Film =>
  applyEdits(
    from,
    from.clips.map(({ id }) => ({ type: 'removeClip', clip: id }) as const),
  );

describe('fn:findLine', () => {
  it('should take the chosen line, else the first one that is missing', () => {
    expect(findLine(film, 'line-3')).toBe(third);
    expect(findLine(film)).toBe(second);
    expect(findLine(film, 'gone')).toBe(second);
    expect(findLine(empty)).toBeUndefined();
  });

  it('should begin with the first line when none is missing', () => {
    const { lines } = applyEdits(film, [
      { type: 'removeLine', line: 'line-2' },
    ]);

    expect(findLine({ ...film, lines })).toBe(lines[0]);
  });
});

describe('fn:listReadLines', () => {
  it('should read one line, or all of them in a talk', () => {
    expect(listReadLines(film, 'line', 'line-1')).toEqual([first]);
    expect(listReadLines(film, 'talk', 'line-1')).toBe(film.lines);
    expect(listReadLines(empty, 'voice')).toEqual([]);
  });
});

describe('fn:listWords', () => {
  it('should join the words of all lines', () => {
    expect(listWords([second!, third!], 'en').map(({ text }) => text)).toEqual([
      'Now',
      'it',
      'takes',
      'one',
      'message',
      'Try',
      'it',
    ]);
  });
});

describe('fn:findNextLine', () => {
  it('should go on after a line and come back to the start', () => {
    const missing = removeClips(film);
    const next = (line?: string): string | undefined =>
      findNextLine(missing, line)?.id;

    expect([next(), next('line-1'), next('line-3')]).toEqual([
      'line-1',
      'line-2',
      'line-1',
    ]);
    expect(findNextLine(film, 'line-2')).toBeUndefined();
  });
});

describe('fn:measurePace', () => {
  it('should compare the takes with a calm speaker', () => {
    const { lines } = film;
    const measure = (text: string): number =>
      measurePace({
        ...film,
        lines: [{ ...lines[0]!, text }, ...lines.slice(1)],
      });

    expect(measurePace(empty)).toBe(1);
    expect(measurePace(film)).toBeGreaterThan(1);
    // a single word that took four seconds says nothing about a pace
    expect(measure('No.')).toBeCloseTo(1.8);
    expect(measure('No. '.repeat(90))).toBeCloseTo(0.6);
    expect(measurePace({ ...film, lines: [] })).toBe(1);
  });
});

describe('fn:isInFilm', () => {
  it('should look for a take on the main lane', () => {
    expect([first!, second!].map((line) => isInFilm(film, line))).toEqual([
      true,
      false,
    ]);
  });
});

describe('fn:nameTake', () => {
  it('should count the takes of a line', () => {
    expect(nameTake(film, first)).toBe('Line 1, take 2');
    expect(nameTake(film, second)).toBe('Line 2, take 1');
    expect(nameTake(film)).toBe('Recording');
  });
});
