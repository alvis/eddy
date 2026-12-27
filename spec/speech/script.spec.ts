import { describe, expect, it } from 'vitest';

import { applyEdit, applyEdits, listMissingLines } from '#film';
import {
  changeWords,
  cutWords,
  listScriptWords,
  listSourceWords,
  readScript,
  restoreWords,
  searchFootage,
  transcriptSchema,
} from '#speech';

import { film, say, transcript, transcripts } from './fixtures';

import type { Film } from '#film';
import type { ScriptWord } from '#speech';

// reads a film as its words, with those that are cut in brackets
const read = (current: Film, words = transcripts): string[] =>
  readScript(current, words).map((item) =>
    'words' in item
      ? item.words
          .map(({ shown, clip }) => (clip ? shown : `(${shown.trim()}) `))
          .join('')
          .trim()
      : `missing: ${item.line.text}`,
  );

// finds the words of a phrase
const find = (current: Film, phrase: string): ScriptWord[] => {
  const all = listScriptWords(readScript(current, transcripts));
  const count = phrase.split(' ').length;
  const start = all.findIndex(
    (_, index) =>
      all
        .slice(index, index + count)
        .map(({ shown }) => shown.trim())
        .join(' ') === phrase,
  );

  return all.slice(start, start + count);
};

const cut = (current: Film, phrase: string): Film =>
  applyEdits(current, cutWords(current, transcripts, find(current, phrase)));

const restore = (current: Film, phrase: string): Film =>
  applyEdits(
    current,
    restoreWords(current, transcripts, find(current, phrase)),
  );

const getRanges = ({ clips }: Film): number[][] =>
  clips.map((clip) => [clip.in, clip.out]);

describe('sc:transcriptSchema', () => {
  it('should accept what the fixtures hold', () => {
    expect(transcriptSchema.parse(transcript)).toEqual(transcript);
  });
});

describe('fn:listSourceWords', () => {
  it('should share the silence between two words', () => {
    const words = listSourceWords(film.sources[0]!, transcript, film.rate);

    expect(words[0]).toEqual({
      index: 0,
      shown: 'Every ',
      isFiller: false,
      heard: { in: 30, out: 42 },
      in: 26,
      out: 44,
    });
    expect(words[4]).toMatchObject({ shown: 'um ', isFiller: true });
    // most of a long pause belongs to the word before it
    expect(words[6]!.out).toBe(words[7]!.heard.in - 4);
    expect(words.at(-1)!.out).toBe(words.at(-1)!.heard.out + 6);
    expect(listSourceWords(film.sources[0]!, transcript, film.rate)).toBe(
      words,
    );
  });
});

describe('fn:readScript', () => {
  it('should begin a passage after each long pause', () => {
    const items = readScript(film, transcripts);

    expect(read(film)).toEqual([
      'Every week I lost um a morning.',
      'Now it takes one message.',
      'Try it today, you know.',
    ]);
    expect(items).toMatchObject([
      { id: 'clip-1', start: 0, isRead: true },
      { id: 'clip-1:7', start: 195 },
      { id: 'clip-1:12', start: 330 },
    ]);
  });

  it('should divide a long passage at the end of a sentence', () => {
    const talk = say(
      `${Array.from({ length: 45 }, () => 'more').join(' ')}. The end.`,
    );

    const long = applyEdit(film, {
      type: 'trimClip',
      clip: 'clip-1',
      range: { in: 0, out: 900 },
    });

    expect(read(long, { talk })).toEqual([
      expect.stringMatching(/more\.$/),
      'The end.',
    ]);
  });

  it('should show words that were cut where they were said', () => {
    const moved = applyEdits(cut(cut(film, 'um'), 'it takes'), [
      { type: 'moveClip', clip: 'clip-3', index: 0 },
    ]);

    expect(read(cut(film, 'um'))[0]).toBe('Every week I lost (um) a morning.');
    expect(read(moved)).toEqual([
      'one message.',
      'Try it today, you know.',
      'Every week I lost (um) a morning.',
      'Now (it) (takes)',
    ]);
  });

  it('should put a passage that is cut out where the one before it ends', () => {
    const getStarts = (current: Film): number[] =>
      readScript(current, transcripts).map((item) =>
        'words' in item ? item.start : -1,
      );
    const end = applyEdit(film, {
      type: 'cutRanges',
      source: 'source-1',
      ranges: [{ in: 170, out: 600 }],
    });
    const [first] = getStarts(end);

    // all three passages, of which only the first one is shown
    expect(first).toBe(0);
    expect(getStarts(end)).toEqual([0, 132, 132]);
    expect(
      getStarts(
        applyEdit(film, {
          type: 'cutRanges',
          source: 'source-1',
          ranges: [{ in: 10, out: 600 }],
        }),
      ),
    ).toEqual([0, 0, 0]);
  });

  it('should tell when a recording was not listened to', () => {
    const both = applyEdit(film, {
      type: 'addClips',
      clips: [{ source: 'source-2', in: 0, out: 60 }],
    });

    expect(readScript(both, {})).toMatchObject([
      { isRead: false, words: [], isOutdated: false },
      { isRead: true, words: [], start: 600 },
    ]);
  });

  it('should show only the take of a line, and the lines that are missing', () => {
    const planned = applyEdits(film, [
      {
        type: 'addLines',
        lines: [
          { text: 'Before.' },
          { text: 'Now it takes one message.' },
          { text: 'After.' },
        ],
      },
      { type: 'trimClip', clip: 'clip-1', range: { in: 208, out: 270 } },
      {
        type: 'addTake',
        take: { line: 'line-2', source: 'source-1', in: 190, out: 280 },
      },
    ]);

    expect(read(planned)).toEqual([
      'missing: Before.',
      '(Now) it takes one message.',
      'missing: After.',
    ]);
    expect(find(planned, 'it takes')).toMatchObject([{ frame: 2 }, {}]);
    expect(
      read(applyEdit(planned, { type: 'removeClip', clip: 'clip-1' })),
    ).toEqual([
      'missing: Before.',
      'missing: Now it takes one message.',
      'missing: After.',
    ]);
  });
});

describe('fn:cutWords', () => {
  it('should cut in the middle of a sentence without a jump', () => {
    // the word is heard from 90 to 102, with 3 frames of silence on both sides
    expect(getRanges(cut(film, 'um'))).toEqual([
      [0, 89],
      [104, 600],
    ]);
  });

  it('should keep the pause after a sentence', () => {
    const result = cut(film, 'a morning.');

    expect(read(result).slice(0, 2)).toEqual([
      'Every week I lost um (a) (morning.)',
      'Now it takes one message.',
    ]);
    // the pause of two seconds is still there
    expect(getRanges(result)).toEqual([
      [0, 103],
      [133, 600],
    ]);
  });

  it('should leave no silence at the edge of a clip', () => {
    expect(
      getRanges(cut(cut(film, 'Every week I'), 'you know.')).map(
        ([start]) => start,
      ),
    ).toEqual([74]);
    expect(getRanges(cut(film, 'you know.')).at(-1)![1]).toBeLessThan(400);
  });

  it('should cut words from several clips, and nothing that is cut already', () => {
    const once = cut(film, 'um');
    const twice = cut(once, 'lost um a');

    expect(read(twice)[0]).toBe('Every week I (lost) (um) (a) morning.');
    expect(cutWords(twice, transcripts, find(twice, 'um'))).toEqual([]);
  });
});

describe('fn:restoreWords', () => {
  it('should undo a cut without a trace', () => {
    expect(getRanges(restore(cut(film, 'um'), 'um'))).toEqual([[0, 600]]);
  });

  it('should bring back some of the words that were cut', () => {
    const result = restore(cut(film, 'week I lost um a'), 'I lost');

    expect(read(result)[0]).toBe('Every (week) I lost (um) (a) morning.');
  });

  it('should bring words back at the start of a clip', () => {
    const result = restore(cut(film, 'Every week I'), 'I');

    expect(read(result)[0]).toBe('(Every) (week) I lost um a morning.');
    expect(result.clips).toHaveLength(1);
  });

  it('should not bring a long pause back', () => {
    const quiet = applyEdit(cut(film, 'Now'), {
      type: 'cutRanges',
      source: 'source-1',
      ranges: [{ in: 140, out: 190 }],
    });
    const result = restore(quiet, 'Now');

    expect(read(result)[1]).toBe('Now it takes one message.');
    expect(getRanges(result)).toEqual([
      [0, 140],
      [191, 600],
    ]);
  });

  it('should bring back words from two places', () => {
    const less = cut(cut(film, 'um'), 'takes');
    const words = [...find(less, 'um'), ...find(less, 'takes')];

    expect(
      getRanges(applyEdits(less, restoreWords(less, transcripts, words))),
    ).toEqual([[0, 600]]);
  });

  it('should need a clip of the source beside the words', () => {
    const words = find(cut(film, 'um'), 'um');
    const empty = applyEdit(film, { type: 'removeClip', clip: 'clip-1' });

    expect(restoreWords(empty, transcripts, words)).toEqual([]);
    expect(restoreWords(film, transcripts, find(film, 'um'))).toEqual([]);
  });
});

describe('fn:changeWords', () => {
  it('should turn a part of the film into a line with new words', () => {
    const words = find(film, 'Now it takes one message.');
    const text = 'Now it takes one minute.';
    const changed = applyEdits(
      film,
      changeWords(film, transcripts, { words, text }),
    );

    expect(changed.clips).toHaveLength(3);
    expect(readScript(changed, transcripts)).toMatchObject([
      { isOutdated: false, line: undefined },
      { isOutdated: true, line: { text } },
      { isOutdated: false, line: undefined },
    ]);
    expect(listMissingLines(changed)).toEqual([]);
  });

  it('should keep the lines in the order of the film', () => {
    const change = (current: Film, phrase: string, text: string): Film =>
      applyEdits(
        current,
        changeWords(current, transcripts, {
          words: find(current, phrase),
          text,
        }),
      );
    const changed = change(
      change(film, 'Now it takes one message.', 'Second.'),
      'Try it today,',
      'Third.',
    );

    expect(
      change(changed, 'Every week', 'First.').lines.map(({ text }) => text),
    ).toEqual(['First.', 'Second.', 'Third.']);
  });

  it('should not change words that are cut', () => {
    const less = cut(film, 'um');

    expect(
      changeWords(less, transcripts, { words: find(less, 'um'), text: 'No.' }),
    ).toEqual([]);
  });
});

describe('fn:searchFootage', () => {
  it('should find what is said and what is seen', () => {
    expect(
      searchFootage(film, transcripts, { query: 'one messages' }),
    ).toMatchObject([
      { kind: 'said', text: 'Now it takes one message. ', word: 7, in: 191 },
    ]);
    expect(searchFootage(film, transcripts, { query: 'Red lamp' })).toEqual([
      {
        source: film.sources[0],
        kind: 'seen',
        text: 'A person sits at a desk with a red lamp.',
        in: 0,
        out: 300,
      },
    ]);
  });

  it('should put the exact words first and stop at the limit', () => {
    const talk = say(
      `it today try. Try it today. ${Array.from({ length: 31 }, () => 'today').join(' ')}`,
    );
    const found = searchFootage(film, { talk }, { query: 'try it today' });

    expect(found.map(({ text }) => text.split(' ').length - 1)).toEqual([
      3, 3, 30, 1,
    ]);
    expect(found[0]!.word).toBe(3);
    expect(
      searchFootage(film, { talk }, { query: 'today', limit: 2 }),
    ).toHaveLength(2);
  });

  it('should find nothing without words to look for', () => {
    expect(searchFootage(film, transcripts, { query: ' ?' })).toEqual([]);
    expect(searchFootage(film, transcripts, { query: 'zebra' })).toEqual([]);
  });
});
