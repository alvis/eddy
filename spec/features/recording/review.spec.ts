import { describe, expect, it } from 'vitest';

import { createFilm } from '#film';

import {
  findContext,
  findLead,
  findNeighbor,
} from '../../../src/features/recording/review/neighbors';
import { describeTake } from '../../../src/features/recording/review/remarks';

import { film } from './fixtures';

const rate = { num: 30, den: 1 };

/**
 * imitates somebody who speaks without a pause, after a click in the room
 * @param level loudness of the voice
 * @returns loudness of every hundredth of a second
 */
const createLevels = (level: number): Uint8Array =>
  new Uint8Array(500).fill(level).fill(255, 0, 5);

const createTake = (
  level: number,
  light?: number,
): Parameters<typeof describeTake>[0] => ({
  in: 30,
  out: 150,
  levels: createLevels(level),
  light,
});

describe('fn:findNeighbor', () => {
  it('should find the clip before a line, or the one after the first', () => {
    const find = (line?: string): string | undefined =>
      findNeighbor(film, line)?.clip.id;

    expect([find('line-1'), find('line-2'), find('line-3'), find()]).toEqual([
      'clip-2',
      'clip-1',
      'clip-1',
      'clip-2',
    ]);
    expect(findNeighbor(createFilm('Empty'))).toBeUndefined();
  });
});

describe('fn:findLead', () => {
  it('should play the last seconds before a line', () => {
    expect(findLead(film, 'line-2')).toEqual({ start: 0, end: 100 });
    expect(findLead(film, 'line-1')).toBeUndefined();
  });
});

describe('fn:findContext', () => {
  it('should stay inside the film', () => {
    expect(findContext(film, 'source-1')).toEqual({ start: 0, end: 200 });
  });
});

describe('fn:describeTake', () => {
  it('should compare a take with the clip beside it', () => {
    const context = {
      rate,
      text: 'Now it takes one message.',
      neighbor: createTake(200, 0.5),
    };

    expect(describeTake(createTake(205, 0.52), context)).toEqual([
      '4.0 s, planned 2.1 s.',
    ]);
    expect(describeTake(createTake(170, 0.4), context)).toEqual([
      '4.0 s, planned 2.1 s.',
      'Darker than the clip beside it.',
      'Quieter than the clip beside it.',
    ]);
    expect(describeTake(createTake(230, 0.7), context).slice(1)).toEqual([
      'Brighter than the clip beside it.',
      'Louder than the clip beside it.',
    ]);
  });

  it('should say first what makes a take useless', () => {
    expect(describeTake(createTake(255), { rate })).toEqual([
      'Too loud in places.',
      '4.0 s.',
    ]);
    expect(
      describeTake(createTake(40), { rate, neighbor: createTake(200) }),
    ).toEqual(['No voice was heard.', '4.0 s.']);
  });

  it('should say nothing about what it does not know', () => {
    expect(
      describeTake(
        { in: 0, out: 45 },
        { rate, neighbor: { in: 0, out: 45, light: 0.4 } },
      ),
    ).toEqual(['1.5 s.']);
  });
});
