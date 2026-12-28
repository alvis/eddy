import type { ScreenChoice } from '#bridge';

import type { Loudness } from '../capture';

import type { DeskTools } from './recording-store';

/** what to do when a device cannot be opened, by the name of the error */
const PROBLEMS: Record<string, string> = {
  NotAllowedError:
    'Eddy may not use the camera or the microphone. Allow both in the privacy settings of this computer, then open this screen again.',
  NotFoundError:
    'No camera or no microphone was found. Connect one, or choose Voice only.',
  NotReadableError:
    'Another app uses the camera or the microphone. Close that app, then open this screen again.',
};

const SCREEN_PROBLEM =
  'This screen cannot be recorded. Allow Eddy to record the screen in the privacy settings of this computer, then start Eddy again.';

/** cameras, microphones and screens that are open */
export class Desk {
  readonly #tools: DeskTools;
  readonly #onMeasure: (loudness: Loudness, seconds: number) => void;
  /** counts the tries, so that an old one never replaces a newer one */
  #round = 0;
  #stopMeter?: () => void;

  /**
   * prepares the desk
   * @param tools what it works with
   * @param onMeasure receives how loud the microphone is
   */
  constructor(
    tools: DeskTools,
    onMeasure: (loudness: Loudness, seconds: number) => void,
  ) {
    this.#tools = tools;
    this.#onMeasure = onMeasure;
  }

  /**
   * opens the devices and follows them
   * @returns way to stop
   */
  public connect(): () => void {
    const { get, set, session, capture, reader } = this.#tools;
    const { bridge } = session.getState();
    const stops = [
      bridge.subscribe('heard', ({ text }) => {
        reader.hear(text);
      }),
      capture.watchDevices(() => {
        void capture.listDevices().then((devices) => {
          set({ devices });
        });
      }),
    ];

    void this.#rescue();
    void this.open();

    return () => {
      for (const stop of stops) {
        stop();
      }

      // a recording that runs is saved before its devices are closed
      void get()
        .cancel()
        .then(async () => {
          this.#close();
          get().setApart(false);
          await this.record();
        });
    };
  }

  /** opens the devices that are chosen */
  public async open(): Promise<void> {
    const { get, set, session, capture } = this.#tools;
    const { rate, size } = session.getState().history.film;
    const { kind, camera, microphone } = get().settings;
    const hasPicture = kind === 'line' || kind === 'missing';

    this.#close();

    const round = this.#round;

    try {
      await this.#allow(hasPicture);

      const stream = await capture.openStream({
        camera,
        microphone,
        hasPicture,
        size,
        rate: rate.num / rate.den,
      });

      // something else was chosen while the device was opened
      if (round !== this.#round) {
        capture.closeStream(stream);

        return;
      }

      this.#stopMeter = capture.measureSound(stream, this.#onMeasure);
      // devices only have names once one of them was opened
      set({
        stream,
        problem: undefined,
        devices: await capture.listDevices(),
      });
    } catch (error) {
      if (round === this.#round) {
        set({ problem: explainProblem(error) });
      }
    }
  }

  /**
   * records a screen beside the person
   * @param choice screen or window, nothing to record none
   */
  public async record(choice?: ScreenChoice): Promise<void> {
    const { get, set, session, capture } = this.#tools;
    const { bridge, notify } = session.getState();

    capture.closeStream(get().screen?.stream);
    set({ screen: undefined, screens: undefined });

    if (!choice) {
      return;
    }

    const { id, name } = choice;

    set({ screen: { name } });

    try {
      await bridge.chooseScreen(id);
      set({ screen: { name, stream: await capture.openScreen() } });
    } catch {
      set({ screen: undefined });
      notify(SCREEN_PROBLEM);
    }
  }

  /** asks which screen is recorded */
  public async offerScreens(): Promise<void> {
    const { set, session } = this.#tools;
    const { bridge, notify } = session.getState();

    try {
      set({ screens: await bridge.listScreens() });
    } catch {
      notify(SCREEN_PROBLEM);
    }
  }

  /** lets go of camera and microphone */
  #close(): void {
    const { get, set, capture } = this.#tools;

    this.#round += 1;
    this.#stopMeter?.();
    this.#stopMeter = undefined;
    capture.closeStream(get().stream);
    set({ stream: undefined });
  }

  /**
   * asks the system for the devices, which only a Mac does
   * @param hasPicture whether a camera is needed
   * @throws {DOMException} when the person refused
   */
  async #allow(hasPicture: boolean): Promise<void> {
    const { bridge } = this.#tools.session.getState();
    const isAllowed =
      (await bridge.allowDevice('microphone')) &&
      (!hasPicture || (await bridge.allowDevice('camera')));

    if (!isAllowed) {
      throw new DOMException('refused by the system', 'NotAllowedError');
    }
  }

  /** brings recordings back that a crash has cut off */
  async #rescue(): Promise<void> {
    const { bridge, id, importFiles, notify } = this.#tools.session.getState();

    try {
      const paths = await bridge.rescueRecordings(id);

      if (paths.length > 0) {
        await importFiles(paths);
        notify('A recording was cut off last time. It is in the library now.');
      }
    } catch (error) {
      notify(error);
    }
  }
}

/**
 * explains why a device cannot be used
 * @param error what the browser said
 * @returns sentence that says what to do
 */
function explainProblem(error: unknown): string {
  const { name, message } = error as Error;

  return PROBLEMS[name] ?? message;
}
