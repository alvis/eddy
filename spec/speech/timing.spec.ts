import { describe, expect, it } from 'vitest';

import { findStretches, parseHeardText, placeWords } from '#speech';

import { alignSounds } from '../../src/speech/align-sounds';
import { ANY_SOUND, spell } from '../../src/speech/spelling';

import type { Sounds, Vocabulary } from '#speech';

const LOUD = 200;
const QUIET = 20;

// writes levels from lengths that are quiet and loud in turn, in hundredths of a second
const makeLevels = (...lengths: number[]): number[] =>
  lengths.flatMap((length, index) =>
    Array.from({ length }, () => (index % 2 === 0 ? QUIET : LOUD)),
  );

const vocabulary: Vocabulary = Object.fromEntries(
  ['<silence>', '<unknown>', ' ', ...'abcdehilmnostwxyé'].map((sign, index) => [
    sign,
    index,
  ]),
);

const signs = { silence: 0, space: 2 };

// makes what a model hears, one sign for each moment, `_` for silence
const hear = (text: string): Sounds => {
  const size = Object.keys(vocabulary).length;
  const scores = new Float32Array(text.length * size);

  for (const [moment, sign] of [...text].entries()) {
    scores[moment * size + (vocabulary[sign] ?? signs.silence)] = 9;
  }

  return { scores, moments: text.length, signs };
};

describe('fn:findStretches', () => {
  it('should find the parts with speech and keep a margin', () => {
    expect(findStretches(makeLevels(100, 900, 200, 700, 300))).toEqual([
      { start: 85, end: 1015 },
      { start: 1185, end: 1915 },
    ]);
  });

  it('should put short sentences together', () => {
    expect(
      findStretches(makeLevels(0, 200, 60, 200, 60, 200, 60, 500, 30)),
    ).toEqual([
      { start: 0, end: 735 },
      { start: 765, end: 1295 },
    ]);
  });

  it('should divide a long part at its quietest moment', () => {
    const levels = makeLevels(150, 2000, 150);

    levels[900] = 150;

    expect(findStretches(levels)).toEqual([
      { start: 135, end: 900 },
      { start: 900, end: 2165 },
    ]);
  });

  it('should find nothing in silence', () => {
    expect(findStretches([])).toEqual([]);
    expect(findStretches(makeLevels(500))).toEqual([]);
  });
});

describe('fn:parseHeardText', () => {
  it('should mark what is only a filler', () => {
    expect(parseHeardText(' So [um,] this is [this is] it.', 'en')).toEqual([
      { shown: 'So ' },
      { shown: 'um, ', isFiller: true },
      { shown: 'this ' },
      { shown: 'is ' },
      { shown: 'this ', isFiller: true },
      { shown: 'is ', isFiller: true },
      { shown: 'it. ' },
    ]);
  });

  it('should keep languages without spaces together', () => {
    const words = parseHeardText('今日は、いい天気です。', 'ja');

    expect(words.length).toBeGreaterThan(3);
    expect(words.map(({ shown }) => shown).join('')).toBe(
      '今日は、いい天気です。',
    );
  });

  it('should read from right to left as well, and nothing from nothing', () => {
    expect(parseHeardText('مرحبا بكم', 'ar')).toEqual([
      { shown: 'مرحبا ' },
      { shown: 'بكم ' },
    ]);
    expect(parseHeardText('...', 'en')).toEqual([]);
  });
});

describe('fn:spell', () => {
  it('should write letters as numbers and mark what has no letter', () => {
    const { a, b, é } = vocabulary;

    expect(spell(['Ab, ', '24€b ', 'É', '你好 ', '— '], vocabulary)).toEqual({
      letters: [a, b, ANY_SOUND, b, é, ANY_SOUND, ANY_SOUND],
      starts: [0, 2, 4, 5, 6],
    });
  });
});

describe('fn:alignSounds', () => {
  it('should find each word where its letters are heard', () => {
    const words = ['hello ', 'all'];

    expect(
      alignSounds(hear('__h_e_l_l_o___ _a_l_l__'), spell(words, vocabulary)),
    ).toEqual([
      { first: 2, last: 10 },
      { first: 16, last: 20 },
    ]);
  });

  it('should give a number the sounds that nothing else explains', () => {
    expect(
      alignSounds(
        hear('in_two_days'),
        spell(['in ', '2 ', 'days'], vocabulary),
      ),
    ).toMatchObject([{ first: 0, last: 1 }, {}, { first: 7, last: 10 }]);
  });

  it('should give up when there is less sound than text', () => {
    expect(
      alignSounds(hear('__'), spell(['hello ', 'all'], vocabulary)),
    ).toBeUndefined();
  });
});

describe('fn:placeWords', () => {
  // two words with half a second between them, and a third right after
  const levels = makeLevels(20, 40, 50, 80, 20);
  const words = [{ shown: 'one ' }, { shown: 'two ' }, { shown: 'six. ' }];
  const stretch = { start: 10, end: 200 };

  it('should put borders where the model hears the next word', () => {
    const sounds = hear('____o_n__e_________t_w_o_s_i__x_____');

    levels[142] = 90;

    const placed = placeWords(
      { words, stretch: { start: 0, end: 210 }, heard: { sounds, vocabulary } },
      levels,
    );

    expect(placed.isExact).toBe(true);
    expect(placed.words.map(({ start, end }) => [start, end])).toEqual([
      [0.17, expect.closeTo(0.63)],
      [expect.closeTo(1.07), expect.any(Number)],
      [expect.any(Number), expect.closeTo(1.93)],
    ]);
  });

  it('should estimate without a model', () => {
    const placed = placeWords({ words, stretch }, levels);
    const [first, second] = placed.words;

    expect(placed.isExact).toBe(false);
    expect(first).toEqual({ shown: 'one ', start: 0.17, end: 0.63 });
    expect(second?.start).toBeCloseTo(1.07);
  });

  it('should estimate when the model heard too little', () => {
    const heard = { sounds: hear('__'), vocabulary };

    expect(placeWords({ words, stretch, heard }, levels).isExact).toBe(false);
  });

  it('should keep all of the time of a word that is whispered', () => {
    const { words: placed } = placeWords(
      { words: [{ shown: 'psst ' }], stretch: { start: 150, end: 200 } },
      makeLevels(500, 500),
    );

    expect(placed).toEqual([{ shown: 'psst ', start: 1.5, end: 2 }]);
  });
});
