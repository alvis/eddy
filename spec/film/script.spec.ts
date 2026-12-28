import { describe, expect, it } from 'vitest';

import {
  applyEdit,
  applyEdits,
  describeEdit,
  estimateBreath,
  estimateSeconds,
  estimateSpeech,
  findLineSpan,
  findTake,
  isOutdated,
  layoutFilm,
  listMissingLines,
  splitWords,
} from '#film';

import { film } from './fixtures';

import type { Edit, Film } from '#film';

/** script of three lines, of which the first and the last are in the film */
const scripted = applyEdits(film, [
  {
    type: 'addLines',
    lines: [
      { heading: 'Opening', text: 'Every week I lost a morning.' },
      { text: 'Now it takes one message.' },
      { text: 'Try it.' },
    ],
  },
  {
    type: 'addTake',
    take: { line: 'line-1', source: 'source-1', in: 90, out: 210 },
  },
  {
    type: 'addTake',
    take: { line: 'line-3', source: 'source-1', in: 290, out: 410 },
  },
  {
    type: 'addTake',
    take: { line: 'line-2', source: 'source-1', in: 440, out: 500 },
  },
]);

const getRanges = ({ clips }: Film): Array<[string, number, number]> =>
  clips.map((clip) => [clip.id, clip.in, clip.out]);

const getTexts = ({ lines }: Film): string[] => lines.map(({ text }) => text);

describe('fn:applyEdit', () => {
  it('should add, move, change and remove lines', () => {
    const changed = applyEdits(scripted, [
      { type: 'addLines', index: 1, lines: [{ text: 'Really.' }] },
      { type: 'moveLine', line: 'line-3', index: 0 },
      { type: 'changeLine', line: 'line-2', change: { text: 'One message.' } },
      { type: 'removeLine', line: 'line-1' },
      { type: 'setLanguage', language: 'en' },
    ]);

    expect(getTexts(changed)).toEqual(['Try it.', 'Really.', 'One message.']);
    expect(changed.lines.map(({ id }) => id)).toEqual([
      'line-3',
      'line-4',
      'line-2',
    ]);
    // the recordings of the removed line stay as plain footage
    expect(changed.takes.map(({ line }) => line)).toEqual(['line-3', 'line-2']);
    expect(getRanges(changed)).toEqual(getRanges(scripted));
    expect(changed.language).toBe('en');
  });

  it('should put a new line where the script says', () => {
    const chosen = applyEdit(scripted, { type: 'chooseTake', take: 'take-3' });

    expect(getRanges(chosen)).toEqual([
      ['clip-1', 100, 200],
      ['clip-3', 440, 500],
      ['clip-2', 300, 400],
    ]);
  });

  it('should put the first line before the others, and a lonely one at the end', () => {
    const { clips } = applyEdits(scripted, [
      { type: 'removeClip', clip: 'clip-1' },
      { type: 'chooseTake', take: 'take-1' },
    ]);
    const other = applyEdits(scripted, [
      { type: 'removeTake', take: 'take-1' },
      { type: 'removeTake', take: 'take-2' },
      { type: 'chooseTake', take: 'take-3' },
    ]);

    expect(clips.map((clip) => clip.in)).toEqual([90, 300]);
    expect(other.clips.map((clip) => clip.in)).toEqual([100, 300, 440]);
  });

  it('should replace all clips of a line and keep what lies beside them', () => {
    const cut = applyEdits(scripted, [
      {
        type: 'addTake',
        take: { line: 'line-1', source: 'source-1', in: 600, out: 640 },
      },
      {
        type: 'cutRanges',
        source: 'source-1',
        ranges: [{ in: 140, out: 160 }],
      },
      {
        type: 'setJoin',
        clip: 'clip-2',
        join: { kind: 'dissolve', frames: 10 },
      },
      {
        type: 'addPiece',
        piece: {
          track: 'music-1',
          source: 'source-3',
          clip: 'clip-1',
          at: 100,
          in: 0,
          length: 400,
        },
      },
      {
        type: 'addZoom',
        zoom: { clip: 'clip-3', at: 180, length: 10, scale: 2, x: 0, y: 0 },
      },
      {
        type: 'addZoom',
        zoom: { clip: 'clip-2', at: 310, length: 10, scale: 2, x: 0, y: 0 },
      },
    ]);
    const chosen = applyEdit(cut, { type: 'chooseTake', take: 'take-4' });

    expect(cut.clips).toHaveLength(3);
    expect(getRanges(chosen)).toEqual([
      ['clip-4', 600, 640],
      ['clip-2', 300, 400],
    ]);
    expect(chosen.clips[1]?.join).toEqual({ kind: 'dissolve', frames: 10 });
    expect(chosen.pieces).toMatchObject([{ clip: 'clip-4', at: 600 }]);
    // 60 of 80 frames into the old line is three quarters into the new one
    expect(chosen.zooms).toMatchObject([
      { clip: 'clip-4', at: 630 },
      { clip: 'clip-2', at: 310 },
    ]);
  });

  describe('with the screen', () => {
    const withScreens = applyEdits(scripted, [
      {
        type: 'addTake',
        take: {
          line: 'line-2',
          source: 'source-1',
          in: 500,
          out: 560,
          screen: { source: 'source-2', shift: -520 },
        },
      },
      {
        type: 'addTake',
        take: {
          line: 'line-2',
          source: 'source-1',
          in: 700,
          out: 760,
          screen: { source: 'source-2', shift: -200 },
        },
      },
    ]);
    const first = applyEdit(withScreens, {
      type: 'chooseTake',
      take: 'take-4',
    });

    it('should show it from its first frame', () => {
      expect(first.pieces).toEqual([
        {
          id: 'piece-1',
          track: 'screen-1',
          source: 'source-2',
          clip: 'clip-3',
          at: 520,
          in: 0,
          length: 40,
          place: 'bubble',
        },
      ]);
      expect(layoutFilm(first).pieces).toMatchObject([
        { start: 120, end: 160 },
      ]);
    });

    it('should give the place of the old screen to the new one', () => {
      const second = applyEdits(first, [
        { type: 'changePiece', piece: 'piece-1', change: { place: 'left' } },
        { type: 'chooseTake', take: 'take-5' },
      ]);

      expect(second.pieces).toMatchObject([
        { clip: 'clip-4', at: 700, in: 500, length: 60, place: 'left' },
      ]);
    });

    it('should leave it out when it has nothing to show', () => {
      const missing = applyEdits(withScreens, [
        {
          type: 'addTake',
          take: {
            line: 'line-2',
            source: 'source-1',
            in: 700,
            out: 760,
            screen: { source: 'source-2', shift: -760 },
          },
        },
        { type: 'chooseTake', take: 'take-6' },
      ]);
      const locked = applyEdits(withScreens, [
        { type: 'changeTrack', track: 'screen-1', change: { isLocked: true } },
        { type: 'chooseTake', take: 'take-4' },
      ]);

      expect(missing.clips).toHaveLength(3);
      expect(missing.pieces).toEqual([]);
      expect(locked.clips).toHaveLength(3);
      expect(locked.pieces).toEqual([]);
    });
  });

  it('should change nothing for a take that is gone or a locked face', () => {
    const locked = applyEdit(scripted, {
      type: 'changeTrack',
      track: 'face',
      change: { isLocked: true },
    });

    expect(applyEdit(scripted, { type: 'chooseTake', take: 'take-9' })).toBe(
      scripted,
    );
    expect(applyEdit(locked, { type: 'chooseTake', take: 'take-3' })).toBe(
      locked,
    );
  });
});

describe('fn:describeEdit', () => {
  it.each([
    [{ type: 'setLanguage', language: 'yue' }, 'Changed the language'],
    [{ type: 'addLines', lines: [{ text: 'One' }] }, 'Added a line'],
    [
      { type: 'addLines', lines: [{ text: 'One' }, { text: 'Two' }] },
      'Added 2 lines',
    ],
    [{ type: 'changeLine', line: 'line-2', change: {} }, 'Changed line 2'],
    [{ type: 'moveLine', line: 'line-3', index: 0 }, 'Moved line 3'],
    [{ type: 'removeLine', line: 'line-1' }, 'Removed line 1'],
    [
      {
        type: 'addTake',
        take: { line: 'line-2', source: 'source-1', in: 0, out: 9 },
      },
      'Recorded line 2',
    ],
    [{ type: 'removeTake', take: 'take-3' }, 'Removed a take of line 2'],
    [{ type: 'chooseTake', take: 'take-2' }, 'Chose a take of line 3'],
  ] satisfies Array<[Edit, string]>)('should describe %o', (edit, label) => {
    expect(describeEdit(scripted, edit)).toBe(label);
  });
});

describe('fn:findTake', () => {
  it('should know the line of a clip after it was trimmed too far', () => {
    const clip = { id: 'clip-9', source: 'source-1', in: 60, out: 300 };

    expect(findTake(scripted, clip)?.id).toBe('take-1');
    expect(findTake(scripted, { ...clip, in: 700, out: 800 })).toBeUndefined();
    expect(findTake(scripted, { ...clip, source: 'source-2' })).toBeUndefined();
  });
});

describe('fn:listMissingLines', () => {
  it('should list the lines that are not in the film', () => {
    expect(listMissingLines(scripted).map(({ id }) => id)).toEqual(['line-2']);
  });
});

describe('fn:splitWords', () => {
  it.each([
    ['en', 'Now, it takes "one".', ['Now', 'it', 'takes', 'one']],
    ['ja', '今日は会議です。', ['今日', 'は', '会議', 'です']],
    ['ar', 'مرحبا بكم', ['مرحبا', 'بكم']],
    [undefined, 'สวัสดีครับ', ['สวัสดี', 'ครับ']],
  ])('should split a line in %s', (language, text, words) => {
    const result = splitWords(text, language);

    expect(result.map((word) => word.text)).toEqual(words);
    expect(result.map(({ shown }) => shown).join('')).toBe(text);
  });

  it('should keep signs before the first word', () => {
    expect(splitWords('"Yes"')).toEqual([
      { text: '', shown: '"' },
      { text: 'Yes', shown: 'Yes"' },
    ]);
    expect(splitWords('')).toEqual([]);
  });
});

describe('fn:estimateSeconds', () => {
  it('should come close to the pace of a calm speaker in any script', () => {
    const english = 'That used to take me eleven messages, now it takes one.';

    // about 150 words a minute, and 300 signs a minute in Chinese
    expect(estimateSeconds(english)).toBeCloseTo(4.4, 0);
    expect(estimateSeconds('以前要發十一個訊息，現在只要一個。')).toBeCloseTo(
      4,
      0,
    );
    expect(estimateSeconds('')).toBe(0);
  });
});

describe('fn:estimateSpeech', () => {
  it('should measure the voice without the breaths', () => {
    expect(estimateSpeech('One, two.')).toBeCloseTo(0.45);
    expect(estimateSpeech('...')).toBe(0);
  });
});

describe('fn:estimateBreath', () => {
  it('should breathe longest at the end of a sentence', () => {
    const [end, comma, word] = ['one。', 'one、', 'one '].map((shown) =>
      estimateBreath({ text: 'one', shown }),
    );

    expect(end).toBeGreaterThan(comma!);
    expect(comma).toBeGreaterThan(word!);
  });
});

describe('fn:findLineSpan', () => {
  it('should find the clips of a line, or where they belong', () => {
    expect(findLineSpan(scripted, 'line-1')).toEqual({ first: 0, end: 1 });
    expect(findLineSpan(scripted, 'line-2')).toEqual({ first: 1, end: 1 });
    expect(findLineSpan(scripted, 'line-3')).toEqual({ first: 1, end: 2 });
  });
});

describe('fn:isOutdated', () => {
  it.each([
    ['the same words', 'Every week, I lost a morning!', false],
    ['other words', 'Every week I lost an hour.', true],
  ])('should compare a take with %s', (_, text, expected) => {
    const changed = applyEdit(scripted, {
      type: 'changeLine',
      line: 'line-1',
      change: { text },
    });

    expect(isOutdated(changed, changed.takes[0]!)).toBe(expected);
  });

  it('should trust a take without a note of its words', () => {
    expect(
      isOutdated(scripted, { ...scripted.takes[0]!, text: undefined }),
    ).toBe(false);
  });
});
