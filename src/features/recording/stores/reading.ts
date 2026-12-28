import { getKeepEdits, selectFilm } from '#session';

import { Listener } from '../capture';
import { findLine, findNextLine, isInFilm, nameTake } from '../prompter/script';
import { findContext, findLead } from '../review/neighbors';
import { reviewTake } from '../review/review-take';

import { Ear } from './ear';
import { isScreenLate } from './state';

import type { Film, Line } from '#film';

import type { Loudness, RecordedStream, RunningRecording } from '../capture';

import type { DeskTools } from './recording-store';
import type { Phase } from './state';

/** moments that are remembered, about ten seconds */
const MOMENTS = 200;

/** recordings shorter than this were started by mistake, in seconds */
const SHORTEST = 1;

const MILLISECONDS = 1000;

/** what the desk shows between two recordings */
const EMPTY = { saved: undefined, remarks: [], seconds: 0, position: 0 };

/** takes one line after the other from the first word into the film */
export class Reading {
  readonly #tools: DeskTools;
  readonly #listener = new Listener();
  readonly #ear: Ear;
  #running?: RunningRecording;
  /** everything that has to end when the reading ends */
  #ends: Array<() => void> = [];
  /** counts the starts, so that one that was left never goes on */
  #round = 0;
  /** ends the wait before a recording */
  #skip?: () => void;

  /**
   * prepares the desk
   * @param tools what it works with
   */
  constructor(tools: DeskTools) {
    this.#tools = tools;
    this.#ear = new Ear(tools);
  }

  /**
   * finds the film as it is saved
   * @returns current film
   */
  get #film(): Film {
    return this.#tools.session.getState().history.film;
  }

  /**
   * finds the line that is worked on
   * @returns line of the script, nothing without a script
   */
  get #line(): Line | undefined {
    return findLine(this.#film, this.#tools.session.getState().line);
  }

  /** waits for the film or the countdown, then begins to record */
  public async start(): Promise<void> {
    const { get, set, capture, reader } = this.#tools;
    const { phase, stream, settings } = get();

    if (
      !stream ||
      isScreenLate(get()) ||
      (phase !== 'idle' && phase !== 'review')
    ) {
      return;
    }

    if (settings.kind === 'missing') {
      this.#chooseMissing();
    }

    this.#round += 1;

    const round = this.#round;

    set(EMPTY);
    reader.restart();
    this.#ends.push(capture.keepAwake(), () => {
      this.#ear.close();
    });
    void this.#ear.open();

    try {
      await this.#wait(round);

      if (round === this.#round) {
        await this.#record(stream);
      }
    } catch (error) {
      this.#fail(error);
    }
  }

  /**
   * follows the voice, and ends the recording after the last word
   * @param loudness how loud the microphone is
   * @param seconds time since the last call
   */
  public measure(loudness: Loudness, seconds: number): void {
    const { get, set, reader } = this.#tools;
    const isVoiced = this.#listener.listen(loudness, seconds);
    const { phase, settings, moments } = get();

    set({
      moments: [...moments, loudness].slice(-MOMENTS),
      verdict: this.#listener.verdict,
    });

    if (phase !== 'read') {
      return;
    }

    set({ seconds: get().seconds + seconds });

    if (settings.isFollowing && !settings.hasPoints) {
      reader.pass(seconds, isVoiced);
    }

    if (reader.isOver && settings.kind !== 'talk') {
      void this.stop();
    }
  }

  /** ends the recording and saves it */
  public async stop(): Promise<void> {
    const { get, set } = this.#tools;

    if (get().phase !== 'read') {
      return;
    }

    this.#end();

    if (!this.#running) {
      set({ phase: 'idle', position: 0 });

      return;
    }

    set({ phase: 'save' });

    try {
      await this.#save(this.#running);
    } catch (error) {
      this.#fail(error);
    }
  }

  /** does the next obvious thing */
  public async press(): Promise<void> {
    const { get, session } = this.#tools;
    const { phase } = get();
    // the recording starts, or the review comes back, once the film stands still
    const pause = (): void => {
      session.getState().setPlaying(false);
    };
    const commands: Partial<Record<Phase, () => Promise<void> | void>> = {
      idle: async () => this.start(),
      review: async () => this.start(),
      read: async () => this.stop(),
      count: () => this.#skip?.(),
      lead: pause,
      replay: pause,
    };

    await commands[phase]?.();
  }

  /** leaves what runs, without losing a recording */
  public async cancel(): Promise<void> {
    const { get, set, session } = this.#tools;
    const { phase } = get();

    if (phase === 'read') {
      await this.stop();
    } else if (phase === 'lead' || phase === 'count') {
      this.#round += 1;
      this.#end();
      this.#skip?.();
      session.getState().setPlaying(false);
      set({ phase: 'idle' });
    } else if (phase === 'replay') {
      session.getState().setPlaying(false);
    } else if (phase === 'review') {
      // the take stays with its line and can still be chosen later
      set({ ...EMPTY, phase: 'idle' });
    }
  }

  /**
   * puts a line on the prompter, unless something runs
   * @param line id of the line
   */
  public async choose(line: string): Promise<void> {
    const { get, session } = this.#tools;

    if (get().phase === 'review') {
      await this.cancel();
    }

    if (get().phase === 'idle') {
      session.getState().openWorkspace('record', line);
    }
  }

  /** puts the recording in the film and goes on to the next line */
  public async keep(): Promise<void> {
    const { get, set, session } = this.#tools;
    const { phase, saved, settings } = get();
    const { keepTake, openWorkspace } = session.getState();

    if (phase !== 'review' || !saved) {
      return;
    }

    const line = this.#line;

    keepTake(saved);
    set({ ...EMPTY, phase: 'idle' });

    const next = findNextLine(this.#film, line?.id);

    if (next) {
      openWorkspace('record', next.id);
    }

    if (next && settings.kind === 'missing') {
      await this.start();
    }
  }

  /** plays the recording between the clips around it */
  public async replay(): Promise<void> {
    const { get, set, session } = this.#tools;
    const { phase, saved } = get();
    const { tryEdits, playSpan, finishDraft } = session.getState();

    if (phase !== 'review' || !saved) {
      return;
    }

    set({ phase: 'replay' });
    tryEdits(getKeepEdits(saved));
    await playSpan(findContext(selectFilm(session.getState()), saved.source));
    finishDraft(false);
    set({ phase: 'review' });
  }

  /** goes to a line that is not in the film, unless the chosen one is not */
  #chooseMissing(): void {
    const line = this.#line;
    const next = findNextLine(this.#film);

    if (line && next && isInFilm(this.#film, line)) {
      this.#tools.session.getState().openWorkspace('record', next.id);
    }
  }

  /**
   * plays the film until the line begins, or counts down where nothing is before it
   * @param round start that waits
   */
  async #wait(round: number): Promise<void> {
    const { get, set, session } = this.#tools;
    const { kind, countdown } = get().settings;
    const line = this.#line;
    const lead =
      line && kind !== 'talk' ? findLead(this.#film, line.id) : undefined;

    if (lead) {
      set({ phase: 'lead' });
      await session.getState().playSpan(lead);

      return;
    }

    await this.#countDown(countdown, round);
  }

  /**
   * shows how many seconds are left
   * @param count number to begin with
   * @param round start that waits
   */
  async #countDown(count: number, round: number): Promise<void> {
    if (count === 0 || round !== this.#round) {
      return;
    }

    this.#tools.set({ phase: 'count', count });

    const isSkipped = await new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => {
        resolve(false);
      }, MILLISECONDS);

      this.#skip = () => {
        clearTimeout(timer);
        resolve(true);
      };
    });

    if (!isSkipped) {
      await this.#countDown(count - 1, round);
    }
  }

  /**
   * begins to record, or only to read along during a talk
   * @param stream sound and picture of the person
   */
  async #record(stream: MediaStream): Promise<void> {
    const { get, set, session, capture } = this.#tools;
    const { bridge, id } = session.getState();

    if (get().settings.kind !== 'talk') {
      this.#running = await capture.recordStreams(
        this.#listStreams(stream),
        id,
        bridge,
      );
    }

    this.#ends.push(
      capture.readSound(stream, (part) => {
        this.#ear.send(part);
      }),
    );
    set({ phase: 'read' });
  }

  /**
   * lists what is recorded with the names of the files
   * @param stream sound and picture of the person
   * @returns recording of the person, and the one of the screen
   */
  #listStreams(stream: MediaStream): RecordedStream[] {
    const { screen, settings } = this.#tools.get();
    const name = nameTake(this.#film, this.#line);
    const recorded = {
      stream,
      name,
      kind: settings.kind === 'voice' ? 'audio' : 'video',
    } as const;

    return screen?.stream
      ? [
          recorded,
          {
            // the same sound in both files shows that they fit together
            stream: new MediaStream([
              ...screen.stream.getVideoTracks(),
              ...stream.getAudioTracks(),
            ]),
            name: `${name}, screen`,
            kind: 'video',
          },
        ]
      : [recorded];
  }

  /**
   * turns a recording into a take and shows what matters about it
   * @param running recording to end
   */
  async #save(running: RunningRecording): Promise<void> {
    const { get, set, session } = this.#tools;
    const line = this.#line;
    const { seconds } = get();
    const [path, screen] = await running.stop();

    this.#running = undefined;

    if (seconds < SHORTEST) {
      set({ ...EMPTY, phase: 'idle' });

      return;
    }

    const saved = await session
      .getState()
      .saveTake({ path: path!, screen, line: line?.id });
    const { history, levels } = session.getState();

    set({
      phase: 'review',
      saved,
      remarks: await reviewTake(history.film, saved, { line, levels }),
    });
  }

  /** ends everything that belongs to one reading */
  #end(): void {
    for (const end of this.#ends) {
      end();
    }

    this.#ends = [];
  }

  /**
   * goes back to the start and tells why
   * @param reason what went wrong
   */
  #fail(reason: unknown): void {
    this.#end();
    this.#running = undefined;
    this.#tools.session.getState().notify(reason);
    this.#tools.set({ ...EMPTY, phase: 'idle' });
  }
}
