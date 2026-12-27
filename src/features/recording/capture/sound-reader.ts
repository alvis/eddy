/** samples in a second that speech services read */
const SAMPLE_RATE = 24_000;

/** samples in one part, a tenth of a second, so words appear while they are said */
const PART_SAMPLES = 2400;

/** largest value of a sample with sixteen bits */
const LOUDEST = 0x7f_ff;

/** reads the parts of a track, which the types of the browser do not know yet */
type TrackReader = new (options: { track: MediaStreamTrack }) => {
  readable: AsyncIterable<AudioData>;
};

/**
 * reads the sound of a stream the way speech services want it
 * @param stream stream with sound
 * @param onPart receives samples of one channel with sixteen bits each
 * @returns way to stop
 */
export function readSound(
  stream: MediaStream,
  onPart: (part: Uint8Array) => void,
): () => void {
  // changes the rate of the sound on the way
  const context = new AudioContext({ sampleRate: SAMPLE_RATE });
  const output = context.createMediaStreamDestination();

  output.channelCount = 1;
  context.createMediaStreamSource(stream).connect(output);

  const track = output.stream.getAudioTracks()[0]!;
  const { readable } = Reflect.construct(
    Reflect.get(globalThis, 'MediaStreamTrackProcessor') as TrackReader,
    [{ track }],
  );

  void passOn(readable, onPart);

  return () => {
    // the parts end together with their track
    track.stop();
    void context.close();
  };
}

/**
 * collects samples until a part is full
 * @param sounds sound in very small pieces
 * @param onPart receives every part
 */
async function passOn(
  sounds: AsyncIterable<AudioData>,
  onPart: (part: Uint8Array) => void,
): Promise<void> {
  let waiting: number[] = [];

  for await (const sound of sounds) {
    const samples = new Float32Array(sound.numberOfFrames);

    sound.copyTo(samples, { planeIndex: 0, format: 'f32-planar' });
    sound.close();
    waiting.push(...samples);

    if (waiting.length < PART_SAMPLES) {
      continue;
    }

    onPart(encodeSound(waiting));
    waiting = [];
  }
}

/**
 * writes samples the way speech services read them
 * @param samples values between -1 and 1
 * @returns bytes of samples with sixteen bits
 */
function encodeSound(samples: number[]): Uint8Array {
  const { buffer, byteOffset, byteLength } = Int16Array.from(
    samples,
    (sample) => Math.max(-1, Math.min(sample, 1)) * LOUDEST,
  );

  return new Uint8Array(buffer, byteOffset, byteLength);
}
