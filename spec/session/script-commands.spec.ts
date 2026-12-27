import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  changeMarked,
  createSessionStore,
  cutMarked,
  findWord,
  getScript,
  listMarkedWords,
  restoreMarked,
} from '#session';

import { film, read } from '../assistant/bench';
import { transcripts } from '../speech/fixtures';

import { bridge } from './fake-bridge';

import type { SessionStore } from '#session';

const key = (index: number) => ({ source: 'source-1', index });

describe('editing the script', () => {
  let store: SessionStore;

  const getLabel = (): string | undefined =>
    store.getState().history.done.at(-1)?.label;

  beforeEach(() => {
    store = createSessionStore({ id: 'Launch', film }, bridge);
    store.setState({ transcripts });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should cut the marked words and bring them back', () => {
    // marked from the end to the beginning
    store.getState().mark({ anchor: key(6), focus: key(4) });
    cutMarked(store);

    expect(read(store.getState().history.film)).toMatch(
      /^Every week I lost Now/,
    );
    expect(getLabel()).toBe('Cut 3 words');

    store.getState().mark({ anchor: key(5), focus: key(6) });
    restoreMarked(store);

    expect(read(store.getState().history.film)).toMatch(
      /^Every week I lost a morning. Now/,
    );
    expect(getLabel()).toBe('Brought back 2 words');

    store.getState().mark({ anchor: key(4), focus: key(4) });
    restoreMarked(store);
    expect(getLabel()).toBe('Brought back a word');
    expect(read(store.getState().history.film)).toBe(read(film));
  });

  it('should write other words for the marked ones', () => {
    store.getState().mark({ anchor: key(12), focus: key(16) });
    changeMarked(store, 'Get it now.');

    const { lines, takes } = store.getState().history.film;

    expect(lines).toMatchObject([{ text: 'Get it now.' }]);
    expect(takes).toMatchObject([{ text: 'Try it today, you know.' }]);
    expect(getLabel()).toBe('Wrote other words for 5 words');
  });

  it('should do nothing without a marking', () => {
    store.getState().mark();
    cutMarked(store);
    store.getState().mark({ anchor: key(0), focus: key(99) });
    cutMarked(store);

    expect(store.getState().history.film).toBe(film);
  });
});

describe('fn:getScript', () => {
  it('should read a film once for each state of the transcripts', () => {
    const script = getScript(film, transcripts);

    expect(getScript(film, transcripts)).toBe(script);
    expect(getScript(film, {})).not.toBe(script);
    expect(listMarkedWords(script.words)).toEqual([]);
  });
});

describe('fn:findWord', () => {
  it('should prefer the clip that was touched', () => {
    const { words } = getScript(film, transcripts);
    const twice = [...words, { ...words[0]!, clip: 'clip-9' }];

    expect(findWord(twice, { ...key(0), clip: 'clip-9' })).toBe(words.length);
    expect(findWord(twice, { ...key(0), clip: 'gone' })).toBe(0);
  });
});
