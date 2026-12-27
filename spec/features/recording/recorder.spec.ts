import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { recordStreams } from '../../../src/features/recording/capture/recorder';

import type { RecordedStream } from '../../../src/features/recording/capture';

/** recorders in the order they were made */
const recorders: FakeRecorder[] = [];

/** recorder that ends when it is told to */
class FakeRecorder extends EventTarget {
  public state = 'inactive';
  public readonly options: MediaRecorderOptions;

  constructor(_: MediaStream, options: MediaRecorderOptions) {
    super();
    this.options = options;
    recorders.push(this);
  }

  public start(): void {
    this.state = 'recording';
  }

  public stop(): void {
    this.state = 'inactive';
    this.send('last');
    this.dispatchEvent(new Event('stop'));
  }

  public send(text: string): void {
    this.dispatchEvent(
      Object.assign(new Event('dataavailable'), { data: new Blob([text]) }),
    );
  }
}

const writer = {
  startRecording:
    vi.fn<Parameters<typeof recordStreams>[2]['startRecording']>(),
  writeRecording:
    vi.fn<Parameters<typeof recordStreams>[2]['writeRecording']>(),
  finishRecording:
    vi.fn<Parameters<typeof recordStreams>[2]['finishRecording']>(),
};

const createStream = (settings?: MediaTrackSettings): MediaStream =>
  ({
    getVideoTracks: () => (settings ? [{ getSettings: () => settings }] : []),
  }) as unknown as MediaStream;

const person: RecordedStream = {
  stream: createStream({ width: 1920, height: 1080, frameRate: 25 }),
  name: 'Line 1',
  kind: 'video',
};

const voice: RecordedStream = {
  stream: createStream(),
  name: 'Voice',
  kind: 'audio',
};

describe('fn:recordStreams', () => {
  const written = (): string[] =>
    writer.writeRecording.mock.calls.map(
      ([id, part]) => `${id}: ${new TextDecoder().decode(part)}`,
    );

  beforeEach(() => {
    vi.stubGlobal('MediaRecorder', FakeRecorder);
    writer.startRecording.mockImplementation(async (_, { name }) => name);
    writer.writeRecording.mockResolvedValue();
    writer.finishRecording.mockImplementation(async (id) => `/films/${id}`);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    recorders.length = 0;
  });

  it('should write every part before the file is finished', async () => {
    const running = await recordStreams([person, voice], 'Launch', writer);

    recorders[0]!.send('first');

    expect(await running.stop()).toEqual(['/films/Line 1', '/films/Voice']);
    expect(written().toSorted()).toEqual([
      'Line 1: first',
      'Line 1: last',
      'Voice: last',
    ]);
    expect(writer.startRecording.mock.calls).toEqual([
      ['Launch', { kind: 'video', name: 'Line 1' }],
      ['Launch', { kind: 'audio', name: 'Voice' }],
    ]);
  });

  it('should leave more room for a larger picture', async () => {
    const small = createStream({ width: 100, height: 100 });

    await recordStreams(
      [person, { ...person, stream: small }, voice],
      'Launch',
      writer,
    );
    // a camera that is not awake does not know its size
    await recordStreams(
      [{ ...person, stream: createStream({}) }],
      'Launch',
      writer,
    );

    expect(recorders.map(({ options }) => options.videoBitsPerSecond)).toEqual([
      20_736_000,
      120_000,
      undefined,
      undefined,
    ]);
  });

  it('should save what came before a device was unplugged', async () => {
    const running = await recordStreams([person], 'Launch', writer);

    recorders[0]!.stop();

    expect(await running.stop()).toEqual(['/films/Line 1']);
    expect(written()).toEqual(['Line 1: last']);
  });

  it('should finish every file and then tell what went wrong', async () => {
    writer.writeRecording.mockRejectedValueOnce(new Error('The disk is full.'));

    const running = await recordStreams([person, voice], 'Launch', writer);

    recorders[0]!.send('first');

    await expect(running.stop()).rejects.toThrow('The disk is full.');
    expect(writer.finishRecording).toHaveBeenCalledTimes(2);
  });
});
