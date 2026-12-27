import { toSeconds } from '#film';

import type { Footage } from '#bridge';
import type { FrameRate, Source } from '#film';
import type { Transcript } from '#speech';

import type { ListeningActions, StoreTools } from './state';

/** what Astra costs for a minute with sound and pictures, estimated from its prices */
const DOLLARS_PER_MINUTE = 0.06;

/** most that is spent without asking, in dollars */
const FREE_HAND = 1;

const SECONDS_PER_MINUTE = 60;

/**
 * creates the actions that find out what is said and seen
 * @param tools what the actions work with
 * @returns actions of the store
 */
export function createListeningActions(tools: StoreTools): ListeningActions {
  const { get, set, bridge } = tools;

  return {
    listen: async (id) => {
      const { film } = get().history;
      const source = film.sources.find((candidate) => candidate.id === id);

      if (source && !Object.hasOwn(get().listening, source.key)) {
        await listenTo(tools, source);
      }
    },
    stopListening: async (key) => {
      set({ listening: omit(get().listening, key) });
      await bridge.cancelTranscribe(key);
    },
  };
}

/**
 * works out about how much it costs to listen to a source
 * @param source source of the film
 * @param rate frame rate of the film
 * @returns dollars
 */
export function estimateListening(
  source: Pick<Source, 'frames'>,
  rate: FrameRate,
): number {
  const seconds = toSeconds(source.frames ?? 0, rate);

  return (seconds / SECONDS_PER_MINUTE) * DOLLARS_PER_MINUTE;
}

/**
 * listens to sources without being asked, as long as that costs little
 * @param tools what the actions work with
 * @param sources sources that are new or were not listened to yet
 */
export async function listenToAll(
  tools: StoreTools,
  sources: Footage[],
): Promise<void> {
  const { accounts, history, transcripts, listening } = tools.get();
  const { rate } = history.film;
  // music is only listened to when somebody asks for it
  const unread = sources.filter(
    ({ key, kind }) =>
      kind !== 'audio' &&
      !Object.hasOwn(transcripts, key) &&
      !Object.hasOwn(listening, key),
  );
  const dollars = unread.reduce(
    (sum, source) => sum + estimateListening(source, rate),
    0,
  );
  const isConnected = accounts.some(
    (account) => account.service === 'openai' && account.isConnected,
  );

  if (isConnected && dollars <= FREE_HAND) {
    await Promise.all(unread.map(async (source) => listenTo(tools, source)));
  }
}

/**
 * finds what was written down for a source before
 * @param tools what the actions work with
 * @param source source of the film
 */
export async function openTranscript(
  tools: StoreTools,
  source: Footage,
): Promise<void> {
  const { get, bridge, notify } = tools;

  try {
    const transcript = await bridge.openTranscript(source.key);

    if (!transcript) {
      return;
    }

    keepTranscript(tools, source.key, transcript);

    if (transcript.timing === 'estimated') {
      // looks for the time of each word again, on this computer and for free
      const { film } = get().history;
      const better = await bridge.transcribe(source, {
        rate: film.rate,
        script: '',
      });

      keepTranscript(tools, source.key, better);
    }
  } catch (error) {
    notify(error);
  }
}

/**
 * listens to one source
 * @param tools what the actions work with
 * @param source source of the film
 */
async function listenTo(tools: StoreTools, source: Footage): Promise<void> {
  const { get, set, bridge, notify } = tools;
  const { key } = source;
  const { rate, lines } = get().history.film;

  set({ listening: { ...get().listening, [key]: 0 } });

  try {
    const transcript = await bridge.transcribe(source, {
      rate,
      // names and rare words are heard better when they are known
      script: lines.map(({ text }) => text).join('\n'),
    });

    keepTranscript(tools, key, transcript);
  } catch (error) {
    // the person knows about it who pressed Stop
    if (Object.hasOwn(get().listening, key)) {
      notify(error);
    }
  } finally {
    set({ listening: omit(get().listening, key) });
  }
}

/**
 * adds a transcript to the open film
 * @param tools what the actions work with
 * @param key fingerprint of the source
 * @param transcript what is said and seen in it
 */
function keepTranscript(
  tools: StoreTools,
  key: string,
  transcript: Transcript,
): void {
  const { get, set } = tools;

  set({ transcripts: { ...get().transcripts, [key]: transcript } });
}

/**
 * leaves one entry out
 * @param shares entries by fingerprint
 * @param key entry to leave out
 * @returns all others
 */
function omit(
  shares: Record<string, number>,
  key: string,
): Record<string, number> {
  const { [key]: _, ...rest } = shares;

  return rest;
}
