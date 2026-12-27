import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { addNews, startTalk } from '#assistant';
import { applyEdit, createFilm } from '#film';
import { createSessionStore, estimateListening } from '#session';

import { film } from '../assistant/bench';
import { transcript } from '../speech/fixtures';

import { announce, bridge, footage, levels } from './fake-bridge';

import type { Transcript } from '#speech';

const CONNECTED = [
  { service: 'openai', isConnected: true },
  { service: 'claude', isConnected: false },
] as const;

const open = (current = createFilm('Launch')) =>
  createSessionStore({ id: 'Launch', film: current }, bridge);

describe('listening to footage', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(async () => new Response(levels)),
    );
    bridge.transcribe.mockResolvedValue(transcript);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  describe('fn:connect', () => {
    it('should find everything that was saved before', async () => {
      const store = open(film);
      const talk = addNews(startTalk(), 'The person had a coffee.');

      bridge.listAccounts.mockResolvedValueOnce([...CONNECTED]);
      bridge.openTranscript.mockImplementation(async (key) =>
        key === 'talk' ? transcript : undefined,
      );
      bridge.openTalk.mockResolvedValueOnce(talk);
      bridge.readPreferences.mockResolvedValueOnce({
        tools: { cut_pauses: 'off' },
      });

      const stop = store.getState().connect();

      await vi.waitFor(() => {
        expect(store.getState()).toMatchObject({
          accounts: CONNECTED,
          spending: { dollars: 0, limit: 20 },
          preferences: { tools: { cut_pauses: 'off' } },
          transcripts: { talk: transcript },
          talk,
        });
      });
      // exact times are not looked for again
      expect(bridge.transcribe).not.toHaveBeenCalled();
      bridge.openTranscript.mockImplementation(async () => undefined);
      stop();
    });

    it('should find better times for a transcript that has estimates', async () => {
      const store = open(film);
      const estimated: Transcript = { ...transcript, timing: 'estimated' };

      bridge.openTranscript.mockResolvedValueOnce(estimated);
      store.getState().connect();

      await vi.waitFor(() => {
        expect(store.getState().transcripts.talk).toBe(transcript);
      });
      expect(bridge.transcribe).toHaveBeenCalledOnce();
    });

    it('should tell what cannot be opened', async () => {
      const store = open(film);

      bridge.openTranscript.mockRejectedValueOnce(new Error('no transcript'));
      store.getState().connect();
      await vi.waitFor(() => {
        expect(store.getState().notice).toBe('no transcript');
      });

      bridge.listAccounts.mockRejectedValueOnce(new Error('no accounts'));
      store.getState().connect();
      await vi.waitFor(() => {
        expect(store.getState().notice).toBe('no accounts');
      });
    });

    it('should follow the news', () => {
      const store = open(film);

      store.getState().connect();
      announce('spending', { dollars: 3, limit: 20 });
      announce('wordModelProgress', { share: 0.4 });
      announce('thoughtText', { text: 'nobody waits' });
      announce('transcribeProgress', { key: 'talk', share: 0.5 });

      expect(store.getState()).toMatchObject({
        spending: { dollars: 3 },
        wordModel: 0.4,
        listening: {},
      });
      expect(store.getState().thought).toBeUndefined();

      announce('wordModelProgress', { share: 1 });
      expect(store.getState().wordModel).toBeUndefined();
    });
  });

  describe('fn:listen', () => {
    it('should write a source down once and show how far it is', async () => {
      const store = open(
        applyEdit(film, {
          type: 'addLines',
          lines: [{ text: 'Meet Slot.' }, { text: 'It is free.' }],
        }),
      );
      const { listen, connect } = store.getState();
      const { promise, resolve } = Promise.withResolvers<Transcript>();

      connect();
      bridge.transcribe.mockReturnValueOnce(promise);

      const listening = listen('source-1');

      await listen('source-1');
      await listen('source-9');
      expect(store.getState().listening).toEqual({ talk: 0 });
      announce('transcribeProgress', { key: 'talk', share: 0.5 });
      expect(store.getState().listening).toEqual({ talk: 0.5 });
      resolve(transcript);
      await listening;

      expect(bridge.transcribe).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ key: 'talk' }),
        { rate: film.rate, script: 'Meet Slot.\nIt is free.' },
      );
      expect(store.getState()).toMatchObject({
        listening: {},
        transcripts: { talk: transcript },
      });
    });

    it('should tell what went wrong, but not that the person stopped it', async () => {
      const store = open(film);
      const { listen, stopListening } = store.getState();

      bridge.transcribe.mockRejectedValueOnce(new Error('no credit'));
      await listen('source-1');
      expect(store.getState().notice).toBe('no credit');
      store.getState().dismissNotice();

      bridge.transcribe.mockImplementationOnce(async () => {
        await stopListening('talk');
        throw new Error('aborted');
      });
      await listen('source-1');

      expect(bridge.cancelTranscribe).toHaveBeenCalledWith('talk');
      expect(store.getState().notice).toBeUndefined();
      expect(store.getState().transcripts).toEqual({});
    });
  });

  describe('listening without being asked', () => {
    it('should listen to a new video while that is cheap', async () => {
      const store = open();

      store.setState({ accounts: [...CONNECTED] });
      await store.getState().importFiles(['/new.mov']);

      await vi.waitFor(() => {
        expect(store.getState().transcripts.new).toBe(transcript);
      });
    });

    it.each([
      ['music', { ...footage, kind: 'audio' as const }, [...CONNECTED]],
      ['a very long video', { ...footage, frames: 60_000 }, [...CONNECTED]],
      ['anything without an account', footage, []],
    ])('should not listen to %s', async (_, source, accounts) => {
      const store = open();

      store.setState({ accounts });
      bridge.readFootage.mockResolvedValueOnce(source);
      await store.getState().importFiles(['/new.mov']);

      expect(store.getState().history.film.sources).toHaveLength(1);
      expect(bridge.transcribe).not.toHaveBeenCalled();
    });

    it('should catch up when OpenAI is connected', async () => {
      const store = open(film);
      const { connectAccount, disconnectAccount } = store.getState();

      bridge.connectAccount.mockRejectedValueOnce(
        new Error(
          "Error invoking remote method 'connectAccount': Error: Claude does not know this key.",
        ),
      );
      await expect(connectAccount('claude', 'key')).rejects.toThrow(
        /^Claude does not know this key.$/,
      );

      await connectAccount('claude', 'key');
      expect(bridge.transcribe).not.toHaveBeenCalled();

      bridge.listAccounts.mockResolvedValueOnce([...CONNECTED]);
      await connectAccount('openai', 'key');
      await vi.waitFor(() => {
        // the song is left out
        expect(Object.keys(store.getState().transcripts)).toEqual([
          'talk',
          'screen',
          'photo',
        ]);
      });

      await disconnectAccount('openai');
      expect(bridge.disconnectAccount).toHaveBeenCalledWith('openai');
      expect(store.getState().accounts).toEqual([]);
    });
  });
});

describe('fn:estimateListening', () => {
  it('should count about six cents for a minute', () => {
    const { rate } = film;

    expect(estimateListening({ frames: 1800 }, rate)).toBeCloseTo(0.06);
    expect(estimateListening({ frames: undefined }, rate)).toBe(0);
  });
});
