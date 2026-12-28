import type { NewRecording, StudioApi } from '#bridge';

/** calls that write a file */
type Writer = Pick<
  StudioApi,
  'finishRecording' | 'startRecording' | 'writeRecording'
>;

/** stream with the file it goes to */
export interface RecordedStream extends NewRecording {
  stream: MediaStream;
}

/** recordings that run together */
export interface RunningRecording {
  /** ends them and returns the paths of the files, in the same order */
  stop: () => Promise<string[]>;
}

/** picture as the camera sees it, and sound without loss */
const FORMATS: Record<NewRecording['kind'], string> = {
  video: 'video/x-matroska;codecs=avc1,pcm',
  audio: 'audio/webm;codecs=pcm',
};

/** bits for each pixel that leave room for color and zooms */
const BITS_PER_PIXEL = 0.4;

/** pictures in a second when a device does not tell */
const USUAL_RATE = 30;

/** time between two parts that are written, as a crash loses the last one */
const PART_MILLISECONDS = 1000;

/** time between two whole pictures, so that editing can jump quickly */
const KEYFRAME_MILLISECONDS = 1000;

/**
 * records streams into files while they run, all from the same moment on
 * @param streams what to record
 * @param film folder of the film
 * @param writer calls that write the files
 * @returns way to end them
 * @throws {Error} when a file cannot be opened
 */
export async function recordStreams(
  streams: RecordedStream[],
  film: string,
  writer: Writer,
): Promise<RunningRecording> {
  const ids = await Promise.all(
    streams.map(async ({ kind, name }) =>
      writer.startRecording(film, { kind, name }),
    ),
  );
  // nothing is awaited in between, so the files begin with the same sound
  const recorders = streams.map((recorded, index) =>
    writeStream(recorded, async (part) =>
      writer.writeRecording(ids[index]!, part),
    ),
  );

  return {
    stop: async () => {
      const ends = await Promise.allSettled(
        recorders.map(async (stop) => stop()),
      );
      // whatever was written becomes a file, even when a part of it is missing
      const paths = await Promise.all(
        ids.map(async (id) => writer.finishRecording(id)),
      );
      const failed = ends.find((end) => end.status === 'rejected');

      if (failed) {
        throw failed.reason;
      }

      return paths;
    },
  };
}

/**
 * hands a stream over in parts while it is recorded
 * @param recorded stream with its kind
 * @param write writes the next part
 * @returns way to end it, which waits until everything is written
 */
function writeStream(
  recorded: RecordedStream,
  write: (part: Uint8Array) => Promise<void>,
): () => Promise<void> {
  const { stream, kind } = recorded;
  const recorder = new MediaRecorder(stream, {
    mimeType: FORMATS[kind],
    videoBitsPerSecond: getBitrate(stream),
    videoKeyFrameIntervalDuration: KEYFRAME_MILLISECONDS,
  } as MediaRecorderOptions);
  let writing = Promise.resolve();

  recorder.addEventListener('dataavailable', ({ data }) => {
    // one after the other, as a part makes no sense before the one before it
    writing = writing.then(async () =>
      write(new Uint8Array(await data.arrayBuffer())),
    );
    // told when the recording ends
    writing.catch(() => undefined);
  });

  const ended = new Promise<void>((resolve) => {
    recorder.addEventListener('stop', () => {
      resolve();
    });
  });

  recorder.start(PART_MILLISECONDS);

  return async () => {
    // a device that was unplugged has ended it already
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }

    await ended;
    await writing;
  };
}

/**
 * works out how many bits the picture needs
 * @param stream stream that is recorded
 * @returns bits in a second, nothing without a picture
 */
function getBitrate(stream: MediaStream): number | undefined {
  const [track] = stream.getVideoTracks();

  if (!track) {
    return undefined;
  }

  const { width = 0, height = 0, frameRate = USUAL_RATE } = track.getSettings();

  return Math.round(width * height * frameRate * BITS_PER_PIXEL) || undefined;
}
