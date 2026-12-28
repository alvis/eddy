import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { applyEdit, createFilm } from '#film';
import { createSessionStore } from '#session';

import { createRecordingStore } from '../../../src/features/recording/stores/recording-store';

import { film } from './fixtures';

import type { Footage, ScreenChoice, StudioBridge } from '#bridge';
import type { SessionStore } from '#session';

import type {
  Capture,
  RecordedStream,
} from '../../../src/features/recording/capture';
import type { RecordingStore } from '../../../src/features/recording/stores/state';

/** loudness of a room and of a voice, in decibels */
const ROOM = -60;
const VOICE = -12;

/** time between two measurements, in seconds */
const STEP = 0.1;

const footage: Footage = {
  key: 'take',
  name: 'Line 2, take 1.mov',
  path: '/Launch/Line 2, take 1.mov',
  kind: 'audio',
  frames: 120,
  hasSound: true,
};

const window1: ScreenChoice = { id: 'window:1', name: 'Slot' };

const devices = {
  cameras: [{ id: 'camera-1', name: 'FaceTime Camera' }],
  microphones: [{ id: 'microphone-1', name: 'Desk microphone' }],
};

/** streams only pass through here, so tracks with names are enough */
class FakeStream {
  readonly #tracks: string[];

  constructor(tracks: string[]) {
    this.#tracks = tracks;
  }

  public getAudioTracks(): string[] {
    return this.#tracks.filter((track) => track.startsWith('sound'));
  }

  public getVideoTracks(): string[] {
    return this.#tracks.filter((track) => track.startsWith('picture'));
  }
}

const createStream = (...tracks: string[]): MediaStream =>
  new FakeStream(tracks) as unknown as MediaStream;

const person = createStream('sound of the person', 'picture of the person');
const shown = createStream('picture of the screen');

/** everything that the desk listens to */
const signals = {
  measure: (_loudness: number, _seconds: number): void => {},
  sound: (_part: Uint8Array): void => {},
  deviceChange: (): void => {},
  heard: (_event: { text: string }): void => {},
};

/** ways to end what the desk has begun */
const ends = {
  meter: vi.fn<() => void>(),
  sound: vi.fn<() => void>(),
  awake: vi.fn<() => void>(),
  devices: vi.fn<() => void>(),
  heard: vi.fn<() => void>(),
};

const stopRecording = vi.fn<() => Promise<string[]>>();

const capture = {
  closeStream: vi.fn<Capture['closeStream']>(),
  keepAwake: vi.fn<Capture['keepAwake']>(() => ends.awake),
  listDevices: vi.fn<Capture['listDevices']>(),
  measureSound: vi.fn<Capture['measureSound']>((_, onMeasure) => {
    signals.measure = onMeasure;

    return ends.meter;
  }),
  openScreen: vi.fn<Capture['openScreen']>(),
  openStream: vi.fn<Capture['openStream']>(),
  readSound: vi.fn<Capture['readSound']>((_, onPart) => {
    signals.sound = onPart;

    return ends.sound;
  }),
  recordStreams: vi.fn<Capture['recordStreams']>(),
  watchDevices: vi.fn<Capture['watchDevices']>((onChange) => {
    signals.deviceChange = onChange;

    return ends.devices;
  }),
} satisfies Capture;

const bridge = {
  allowDevice: vi.fn<StudioBridge['allowDevice']>(),
  chooseScreen: vi.fn<StudioBridge['chooseScreen']>(),
  listScreens: vi.fn<StudioBridge['listScreens']>(),
  preparePreview: vi.fn<StudioBridge['preparePreview']>(),
  readFootage: vi.fn<StudioBridge['readFootage']>(),
  rescueRecordings: vi.fn<StudioBridge['rescueRecordings']>(),
  saveFilm: vi.fn<StudioBridge['saveFilm']>(),
  sendSound: vi.fn<StudioBridge['sendSound']>(),
  startListening: vi.fn<StudioBridge['startListening']>(),
  stopListening: vi.fn<StudioBridge['stopListening']>(),
  subscribe: (_, listener) => {
    signals.heard = listener as typeof signals.heard;

    return ends.heard;
  },
} satisfies Partial<StudioBridge>;

/** what the browser keeps between two visits */
const kept = new Map<string, string>();

const createDesk = (
  opened = film,
): { session: SessionStore; desk: RecordingStore } => {
  const session = createSessionStore(
    { id: 'Launch', film: opened },
    bridge as Partial<StudioBridge> as StudioBridge,
  );

  return { session, desk: createRecordingStore(session, capture) };
};

const listen = (loudness: number, seconds: number): void => {
  for (let time = 0; time < seconds; time += STEP) {
    signals.measure(loudness, STEP);
  }
};

describe('fn:createRecordingStore', () => {
  let session: SessionStore;
  let desk: RecordingStore;
  let leave: () => void;

  const wait = async (check: () => void): Promise<void> => {
    await vi.waitFor(check);
  };

  // opens the screen and waits until everything on it can be used
  const open = async (opened = film): Promise<void> => {
    ({ session, desk } = createDesk(opened));
    leave = desk.getState().connect();
    await wait(() => {
      expect(desk.getState().stream).toBe(person);
    });
  };

  // starts at once, without the clips before the line
  const read = async (line = 'line-1'): Promise<void> => {
    desk.getState().changeSettings({ countdown: 0 });
    session.getState().openWorkspace('record', line);

    const started = desk.getState().start();

    session.getState().setPlaying(false);
    await started;

    expect(desk.getState().phase).toBe('read');
  };

  const review = async (line?: string): Promise<void> => {
    await read(line);
    listen(VOICE, 2);
    await desk.getState().stop();

    expect(desk.getState().phase).toBe('review');
  };

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => kept.set(key, value),
    });
    vi.stubGlobal(
      'fetch',
      vi.fn<typeof fetch>(
        async () =>
          new Response(new Uint8Array(400).fill(20).fill(200, 100, 300)),
      ),
    );
    vi.stubGlobal('MediaStream', FakeStream);
    vi.stubGlobal(
      'Image',
      class {
        public decode = async (): Promise<void> => {
          throw new Error('there is no picture here');
        };
      },
    );
    kept.clear();
    bridge.allowDevice.mockResolvedValue(true);
    bridge.listScreens.mockResolvedValue([window1]);
    bridge.preparePreview.mockResolvedValue();
    bridge.readFootage.mockResolvedValue(footage);
    bridge.rescueRecordings.mockResolvedValue([]);
    capture.listDevices.mockResolvedValue(devices);
    capture.openScreen.mockResolvedValue(shown);
    capture.openStream.mockResolvedValue(person);
    capture.recordStreams.mockResolvedValue({ stop: stopRecording });
    stopRecording.mockResolvedValue([footage.path]);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  describe('devices', () => {
    it('should open camera and microphone and let go of them', async () => {
      await open();

      expect(bridge.allowDevice.mock.calls).toEqual([
        ['microphone'],
        ['camera'],
      ]);
      expect(capture.openStream).toHaveBeenCalledWith({
        camera: undefined,
        microphone: undefined,
        hasPicture: true,
        size: film.size,
        rate: 30,
      });
      await wait(() => {
        expect(desk.getState().devices).toEqual(devices);
      });

      leave();

      await wait(() => {
        expect(capture.closeStream).toHaveBeenCalledWith(person);
      });
      expect(ends.meter).toHaveBeenCalledOnce();
      expect(ends.devices).toHaveBeenCalledOnce();
      expect(ends.heard).toHaveBeenCalledOnce();
    });

    it('should list devices again when one is plugged in', async () => {
      await open();
      capture.listDevices.mockResolvedValue({ ...devices, cameras: [] });
      signals.deviceChange();

      await wait(() => {
        expect(desk.getState().devices.cameras).toEqual([]);
      });
    });

    it('should need no camera for a voice', async () => {
      await open();
      vi.clearAllMocks();
      desk.getState().changeSettings({ kind: 'voice' });

      await wait(() => {
        expect(capture.openStream).toHaveBeenCalledWith(
          expect.objectContaining({ hasPicture: false }),
        );
      });
      expect(bridge.allowDevice.mock.calls).toEqual([['microphone']]);
    });

    it.each([
      ['NotFoundError', /^No camera or no microphone was found/u],
      ['NotReadableError', /^Another app uses the camera/u],
      ['AbortError', /^the browser gave up$/u],
    ])('should explain %s', async (name, sentence) => {
      capture.openStream.mockRejectedValue(
        new DOMException('the browser gave up', name),
      );
      ({ desk } = createDesk());
      await desk.getState().open();

      expect(desk.getState().problem).toMatch(sentence);
      expect(desk.getState().stream).toBeUndefined();
    });

    it('should explain what to do when the system refuses', async () => {
      bridge.allowDevice.mockResolvedValue(false);
      ({ desk } = createDesk());
      await desk.getState().open();

      expect(desk.getState().problem).toMatch(/^Eddy may not use the camera/u);
      expect(capture.openStream).not.toHaveBeenCalled();
    });

    it('should forget a device that opens after another was chosen', async () => {
      const late = Promise.withResolvers<MediaStream>();
      const broken = Promise.withResolvers<MediaStream>();
      const old = createStream();

      capture.openStream
        .mockReturnValueOnce(late.promise)
        .mockReturnValueOnce(broken.promise);
      ({ desk } = createDesk());

      const opening = [desk.getState().open(), desk.getState().open()];

      await wait(() => {
        expect(capture.openStream).toHaveBeenCalledTimes(2);
      });
      await desk.getState().open();
      late.resolve(old);
      broken.reject(new Error('too late to matter'));
      await Promise.all(opening);

      expect(capture.closeStream).toHaveBeenCalledWith(old);
      expect(desk.getState()).toMatchObject({
        stream: person,
        problem: undefined,
      });
    });

    it('should bring back what a crash has cut off', async () => {
      bridge.rescueRecordings.mockResolvedValue([footage.path]);
      await open();

      await wait(() => {
        expect(session.getState().notice).toMatch(/^A recording was cut off/u);
      });
      expect(session.getState().history.film.sources.at(-1)).toMatchObject({
        key: footage.key,
      });
    });

    it('should say so when nothing can be brought back', async () => {
      bridge.rescueRecordings.mockRejectedValue(new Error('The disk is full.'));
      await open();

      await wait(() => {
        expect(session.getState().notice).toBe('The disk is full.');
      });
    });
  });

  describe('screens', () => {
    it('should record a screen in a file of its own', async () => {
      await open();
      await desk.getState().offerScreens();

      expect(desk.getState().screens).toEqual([window1]);

      const screen = Promise.withResolvers<MediaStream>();

      capture.openScreen.mockReturnValueOnce(screen.promise);

      const choosing = desk.getState().recordScreen(window1);

      // without the screen the recording would miss a part
      await desk.getState().start();

      expect(desk.getState()).toMatchObject({
        phase: 'idle',
        screens: undefined,
        screen: { name: 'Slot' },
      });

      screen.resolve(shown);
      await choosing;
      await read();

      const [streams] = capture.recordStreams.mock.calls[0]!;

      expect(bridge.chooseScreen).toHaveBeenCalledWith('window:1');
      expect(
        streams.map(({ name, kind, stream }: RecordedStream) => ({
          name,
          kind,
          tracks: [...stream.getVideoTracks(), ...stream.getAudioTracks()],
        })),
      ).toEqual([
        {
          name: 'Line 1, take 2',
          kind: 'video',
          tracks: ['picture of the person', 'sound of the person'],
        },
        {
          name: 'Line 1, take 2, screen',
          kind: 'video',
          tracks: ['picture of the screen', 'sound of the person'],
        },
      ]);

      await desk.getState().recordScreen();

      expect(capture.closeStream).toHaveBeenCalledWith(shown);
      expect(desk.getState().screen).toBeUndefined();
    });

    it('should explain how to allow a screen', async () => {
      await open();
      bridge.listScreens.mockRejectedValue(new Error('refused'));
      await desk.getState().offerScreens();

      expect(session.getState().notice).toMatch(/^This screen cannot/u);

      session.getState().dismissNotice();
      capture.openScreen.mockRejectedValueOnce(new Error('refused'));
      await desk.getState().recordScreen(window1);

      expect(session.getState().notice).toMatch(/^This screen cannot/u);
      expect(desk.getState().screen).toBeUndefined();
    });
  });

  describe('settings', () => {
    it('should remember what was chosen', async () => {
      await open();
      capture.openStream.mockClear();
      desk.getState().changeSettings({ textSize: 60 });

      expect(capture.openStream).not.toHaveBeenCalled();
      expect(createDesk().desk.getState().settings).toMatchObject({
        kind: 'line',
        textSize: 60,
      });
    });

    it('should open a device that was chosen', async () => {
      await open();
      capture.openStream.mockClear();
      desk.getState().changeSettings({ camera: 'camera-1' });
      desk.getState().changeSettings({ microphone: 'microphone-1' });

      await wait(() => {
        expect(capture.openStream).toHaveBeenLastCalledWith(
          expect.objectContaining({
            camera: 'camera-1',
            microphone: 'microphone-1',
          }),
        );
      });
    });

    it('should keep one set-up for each name', () => {
      ({ desk } = createDesk());
      desk.getState().saveSetup('Kitchen');
      desk.getState().saveSetup('Desk');
      desk.getState().changeSettings({ textSize: 30 });
      desk.getState().saveSetup('Kitchen');

      expect(
        createDesk()
          .desk.getState()
          .setups.map(({ name, settings }) => [name, settings.textSize]),
      ).toEqual([
        ['Desk', 46],
        ['Kitchen', 30],
      ]);
    });
  });

  describe('reading', () => {
    beforeEach(async () => open());

    it('should take a line from its first word into the film', async () => {
      session.getState().openWorkspace('record', 'line-2');

      const started = desk.getState().press();

      // the clip before the line plays first, and can be skipped
      await wait(() => {
        expect(desk.getState().phase).toBe('lead');
      });
      expect(session.getState()).toMatchObject({
        isPlaying: true,
        stopAt: 100,
      });
      await desk.getState().press();
      await started;

      expect(desk.getState().phase).toBe('read');
      expect(capture.recordStreams).toHaveBeenCalledWith(
        [{ stream: person, name: 'Line 2, take 1', kind: 'video' }],
        'Launch',
        session.getState().bridge,
      );
      expect(bridge.startListening).toHaveBeenCalledWith({
        language: 'en',
        script: 'Now it takes one message.',
      });

      const part = new Uint8Array(2);

      signals.sound(part);

      expect(bridge.sendSound).toHaveBeenCalledWith(part);

      listen(VOICE, 0.5);
      signals.heard({ text: 'now it takes' });

      expect(desk.getState().position).toBe(3);

      signals.heard({ text: 'now it takes one message' });
      listen(ROOM, 1.5);

      // the silence after the last word ends it
      await wait(() => {
        expect(desk.getState().phase).toBe('review');
      });
      expect(bridge.stopListening).toHaveBeenCalledOnce();
      expect(ends.awake).toHaveBeenCalledOnce();
      expect(ends.sound).toHaveBeenCalledOnce();
      expect(desk.getState().remarks[0]).toMatch(
        /^2\.\d s, planned 2\.1 s\.$/u,
      );

      await desk.getState().keep();

      expect(session.getState().history.film.clips).toMatchObject([
        { source: 'source-1' },
        { source: 'source-4' },
        { source: 'source-1' },
      ]);
      expect(desk.getState()).toMatchObject({
        phase: 'idle',
        saved: undefined,
      });
    });

    it('should count down where nothing is before the line', async () => {
      vi.useFakeTimers();

      const started = desk.getState().chooseLine('line-1');
      const reading = started.then(async () => desk.getState().start());

      await vi.advanceTimersByTimeAsync(1100);

      expect(desk.getState()).toMatchObject({ phase: 'count', count: 2 });

      await vi.advanceTimersByTimeAsync(2000);
      await reading;

      expect(desk.getState().phase).toBe('read');
    });

    it('should start at once when the countdown is skipped', async () => {
      await desk.getState().chooseLine('line-1');

      const started = desk.getState().press();

      expect(desk.getState()).toMatchObject({ phase: 'count', count: 3 });

      await desk.getState().press();
      await started;

      expect(desk.getState().phase).toBe('read');
    });

    it('should not record after somebody has left', async () => {
      await desk.getState().chooseLine('line-1');

      const counted = desk.getState().start();

      await desk.getState().cancel();
      await counted;

      session.getState().openWorkspace('record', 'line-2');

      const led = desk.getState().start();

      await desk.getState().cancel();
      await led;

      expect(session.getState().isPlaying).toBe(false);
      expect(desk.getState().phase).toBe('idle');
      expect(capture.recordStreams).not.toHaveBeenCalled();
    });

    it('should do nothing while it cannot record', async () => {
      desk.setState({ stream: undefined });
      await desk.getState().start();
      await desk.getState().stop();
      await desk.getState().keep();
      await desk.getState().replay();
      desk.setState({ phase: 'save' });
      await desk.getState().press();
      await desk.getState().cancel();
      await desk.getState().chooseLine('line-3');

      expect(capture.recordStreams).not.toHaveBeenCalled();
      expect(session.getState().line).toBeUndefined();
    });

    it('should drop what was too short to be meant', async () => {
      await read();
      listen(VOICE, 0.5);
      await desk.getState().press();

      expect(desk.getState().phase).toBe('idle');
      expect(bridge.readFootage).not.toHaveBeenCalled();
    });

    it('should save what was said when somebody leaves', async () => {
      await read();
      listen(VOICE, 2);
      leave();

      await wait(() => {
        expect(session.getState().history.film.takes).toHaveLength(3);
      });
    });

    it('should tell what went wrong', async () => {
      capture.recordStreams.mockRejectedValueOnce(
        new Error('The disk is full.'),
      );
      desk.getState().changeSettings({ countdown: 0 });
      await desk.getState().chooseLine('line-1');
      await desk.getState().start();

      expect(desk.getState().phase).toBe('idle');
      expect(session.getState().notice).toBe('The disk is full.');

      session.getState().dismissNotice();
      stopRecording.mockRejectedValueOnce(new Error('The disk is gone.'));
      await read();
      listen(VOICE, 2);
      await desk.getState().stop();

      expect(desk.getState().phase).toBe('idle');
      expect(session.getState().notice).toBe('The disk is gone.');
    });

    it('should record a voice without a script', async () => {
      await open(createFilm('Empty'));
      desk.getState().changeSettings({ kind: 'voice', countdown: 0 });
      await wait(() => {
        expect(desk.getState().stream).toBe(person);
      });
      await desk.getState().start();

      expect(capture.recordStreams.mock.calls[0]![0]).toMatchObject([
        { name: 'Recording', kind: 'audio' },
      ]);
      expect(bridge.startListening).not.toHaveBeenCalled();

      listen(VOICE, 2);
      // nobody listens, so the sound stays here
      signals.sound(new Uint8Array(2));
      await desk.getState().stop();
      await desk.getState().keep();

      expect(bridge.sendSound).not.toHaveBeenCalled();
      expect(session.getState().history.film.clips).toHaveLength(1);
    });

    it('should only show the text during a talk', async () => {
      desk.getState().changeSettings({ kind: 'talk', countdown: 0 });
      await wait(() => {
        expect(desk.getState().stream).toBe(person);
      });
      await desk.getState().start();
      signals.heard({
        text: 'every week i lost a morning now it takes one message try it',
      });
      listen(ROOM, 5);

      expect(desk.getState()).toMatchObject({ phase: 'read', position: 13 });
      expect(capture.recordStreams).not.toHaveBeenCalled();

      await desk.getState().stop();

      expect(desk.getState().phase).toBe('idle');
    });

    it('should go from one missing line to the next', async () => {
      session
        .getState()
        .edit([{ type: 'addLines', lines: [{ text: 'It is free.' }] }]);
      desk.getState().changeSettings({ kind: 'missing', countdown: 0 });
      await wait(() => {
        expect(desk.getState().stream).toBe(person);
      });
      session.getState().openWorkspace('record', 'line-3');

      const first = desk.getState().start();

      expect(session.getState().line).toBe('line-2');
      session.getState().setPlaying(false);
      await first;
      listen(VOICE, 2);
      await desk.getState().stop();

      const second = desk.getState().keep();

      await wait(() => {
        expect(desk.getState().phase).toBe('lead');
      });
      session.getState().setPlaying(false);
      await second;

      expect(session.getState().line).toBe('line-4');
      expect(desk.getState().phase).toBe('read');
    });

    it('should play a take between the clips around it', async () => {
      await review('line-2');

      const { clips } = session.getState().history.film;
      const played = desk.getState().replay();

      expect(desk.getState().phase).toBe('replay');
      expect(session.getState().draft?.film.clips).toHaveLength(3);

      await desk.getState().cancel();
      await played;

      expect(session.getState().draft).toBeUndefined();
      expect(session.getState().history.film.clips).toBe(clips);
      expect(desk.getState().phase).toBe('review');
    });

    it('should record a line once more', async () => {
      await review();
      desk.getState().changeSettings({ countdown: 3 });

      const again = desk.getState().press();

      expect(desk.getState()).toMatchObject({ phase: 'count', remarks: [] });

      await desk.getState().press();
      await again;

      expect(capture.recordStreams).toHaveBeenLastCalledWith(
        [expect.objectContaining({ name: 'Line 1, take 3' })],
        expect.anything(),
        expect.anything(),
      );
    });

    it('should leave a take with its line when another is chosen', async () => {
      await review();
      await desk.getState().chooseLine('line-3');

      expect(session.getState().line).toBe('line-3');
      expect(session.getState().history.film.takes).toHaveLength(3);
      expect(desk.getState()).toMatchObject({ phase: 'idle', remarks: [] });
    });
  });

  describe('text', () => {
    beforeEach(async () => open());

    it('should stay at the same word while the line is changed', async () => {
      await read();
      signals.heard({ text: 'every week i' });

      expect(desk.getState().position).toBe(3);

      session.setState(({ history }) => ({
        history: {
          ...history,
          film: applyEdit(history.film, {
            type: 'changeLine',
            line: 'line-1',
            change: { text: 'Every week I lost a whole morning.' },
          }),
        },
      }));
      signals.heard({ text: 'every week i lost a whole' });

      expect(desk.getState().position).toBe(6);
    });

    it('should go back and on by hand', async () => {
      await read();
      desk.getState().move(4);
      desk.getState().move(-1);

      expect(desk.getState().position).toBe(3);
    });

    it('should stand still when it is not to follow', async () => {
      desk.getState().changeSettings({ isFollowing: false });
      await read();
      listen(VOICE, 3);

      expect(desk.getState().position).toBe(0);
      expect(bridge.startListening).not.toHaveBeenCalled();
    });

    it('should follow the pace when nobody understands the words', async () => {
      bridge.startListening.mockRejectedValueOnce(
        new Error('No account is connected.'),
      );
      await read();
      listen(ROOM, 1);
      listen(VOICE, 1);

      expect(desk.getState().deafness).toBe('No account is connected.');
      expect(desk.getState().position).toBeGreaterThan(0);
    });

    it('should hang up when listening begins too late', async () => {
      const late = Promise.withResolvers<void>();
      const broken = Promise.withResolvers<void>();

      bridge.startListening
        .mockReturnValueOnce(late.promise)
        .mockReturnValueOnce(broken.promise);
      await read();
      await desk.getState().stop();

      expect(bridge.stopListening).not.toHaveBeenCalled();

      await read();
      await desk.getState().stop();
      late.resolve();
      broken.reject(new Error('too late to matter'));

      await wait(() => {
        expect(bridge.stopListening).toHaveBeenCalledOnce();
      });
      expect(desk.getState().deafness).toBeUndefined();
    });

    it('should change the words of one line at a time', () => {
      desk.getState().editLine('line-2');

      expect(desk.getState().editing).toBe('line-2');

      desk.getState().editLine();

      expect(desk.getState().editing).toBeUndefined();
    });
  });
});
