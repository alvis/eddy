import { z } from 'zod';

import type { ListeningHints } from '#bridge';

import type { Wallet } from './paid-call';

/** what the service needs */
export interface SpeechParams {
  /** model that turns speech into words while it is spoken */
  model: string;
  /** key of the account, and what was spent so far */
  wallet: Wallet;
  /** receives everything that was understood since listening began */
  onHeard: (text: string) => void;
  /** where the service answers */
  address?: string;
}

/** news about words, everything else the service says does not matter here */
const eventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('conversation.item.input_audio_transcription.delta'),
    item_id: z.string(),
    /** words that were added */
    delta: z.string(),
  }),
  z.object({
    type: z.literal('conversation.item.input_audio_transcription.completed'),
    item_id: z.string(),
    /** the whole sentence, which may differ from the first guess */
    transcript: z.string(),
  }),
]);

/** sound that a sentence is made of */
interface Turn {
  hasVoice: boolean;
  /** quiet parts since the last word */
  quiet: number;
}

const ADDRESS = 'wss://api.openai.com/v1/realtime?intent=transcription';

/** samples in a second */
const SAMPLE_RATE = 24_000;

const BYTES_PER_SAMPLE = 2;

const SECONDS_PER_MINUTE = 60;

/** price of the live model on 2026-12-27 */
const DOLLARS_PER_MINUTE = 0.017;

/** letters of the script that the service gets to know names and numbers */
const LONGEST_HINT = 2000;

/** quieter than any voice in front of a microphone, as a sample */
const QUIET = 0x01_00;

/** quiet parts that end a sentence, about half a second */
const PAUSE_PARTS = 5;

/** turns speech into words while somebody reads */
export class SpeechService {
  readonly #params: SpeechParams;
  #socket?: WebSocket;
  /** samples that were sent and have to be paid */
  #samples = 0;
  #turn: Turn = { hasVoice: false, quiet: 0 };

  /**
   * prepares the service without calling it
   * @param params what it needs
   */
  constructor(params: SpeechParams) {
    this.#params = params;
  }

  /**
   * opens the line to the service
   * @param hints what is read and in which language
   * @throws {Error} when no account is connected or the service refuses
   */
  public async start(hints: ListeningHints): Promise<void> {
    await this.stop();

    const { address = ADDRESS, wallet, onHeard } = this.#params;

    await wallet.spending.check();

    const key = await wallet.accounts.getKey('openai');
    const socket = new WebSocket(address, {
      headers: { Authorization: `Bearer ${key}` },
    } as unknown as string[]);
    /** words of each sentence, in the order they were spoken */
    const sentences = new Map<string, string>();

    this.#socket = socket;
    this.#turn = { hasVoice: false, quiet: 0 };

    socket.addEventListener('message', ({ data }) => {
      const { data: event } = eventSchema.safeParse(JSON.parse(String(data)));

      if (!event) {
        return;
      }

      const { item_id: id } = event;

      sentences.set(
        id,
        'delta' in event
          ? `${sentences.get(id) ?? ''}${event.delta}`
          : event.transcript,
      );
      onHeard([...sentences.values()].join(' '));
    });

    await waitForOpening(socket);
    this.#tell({
      type: 'session.update',
      session: createSession(this.#params.model, hints),
    });
  }

  /**
   * hands over the next sound
   * @param part samples of one channel with sixteen bits
   */
  public send(part: Uint8Array): void {
    if (this.#socket?.readyState !== WebSocket.OPEN) {
      return;
    }

    this.#samples += part.length / BYTES_PER_SAMPLE;
    this.#tell({
      type: 'input_audio_buffer.append',
      audio: Buffer.from(part).toString('base64'),
    });

    if (!this.#isTurnOver(part)) {
      return;
    }

    this.#tell({ type: 'input_audio_buffer.commit' });
    this.#turn = { hasVoice: false, quiet: 0 };
  }

  /** closes the line and notes what it cost */
  public async stop(): Promise<void> {
    const minutes = this.#samples / SAMPLE_RATE / SECONDS_PER_MINUTE;

    this.#socket?.close();
    this.#socket = undefined;
    this.#samples = 0;

    if (minutes > 0) {
      await this.#params.wallet.spending.add({
        service: 'openai',
        dollars: minutes * DOLLARS_PER_MINUTE,
      });
    }
  }

  /**
   * listens for the pause after a sentence, as the model does not do that
   * @param part next sound
   * @returns whether the sentence is over
   */
  #isTurnOver(part: Uint8Array): boolean {
    const samples = Buffer.from(part);
    let peak = 0;

    for (let at = 0; at < samples.length; at += BYTES_PER_SAMPLE) {
      peak = Math.max(peak, Math.abs(samples.readInt16LE(at)));
    }

    const turn = this.#turn;

    turn.quiet = peak > QUIET ? 0 : turn.quiet + 1;
    turn.hasVoice ||= peak > QUIET;

    return turn.hasVoice && turn.quiet === PAUSE_PARTS;
  }

  /**
   * sends something to the service
   * @param message what the service reads
   */
  #tell(message: object): void {
    this.#socket?.send(JSON.stringify(message));
  }
}

/**
 * describes what the service has to listen for
 * @param model model that listens
 * @param hints what is read and in which language
 * @returns settings the service reads
 */
function createSession(model: string, hints: ListeningHints): object {
  const { language, script } = hints;

  return {
    type: 'transcription',
    audio: {
      input: {
        format: { type: 'audio/pcm', rate: SAMPLE_RATE },
        transcription: {
          model,
          prompt: script.slice(0, LONGEST_HINT),
          delay: 'low',
          // the service knows languages, not the ways to write them
          ...(language && { languages: [new Intl.Locale(language).language] }),
        },
        turn_detection: null,
      },
    },
  };
}

/**
 * waits until the service can be used
 * @param socket line that is being opened
 * @returns settled when the service answers
 */
async function waitForOpening(socket: WebSocket): Promise<void> {
  return new Promise((resolve, reject) => {
    socket.addEventListener('open', () => {
      resolve();
    });
    socket.addEventListener('close', () => {
      reject(
        new Error(
          'OpenAI does not answer. Check the connection and the key of the account.',
        ),
      );
    });
  });
}
