/** loudness of a moment, in decibels below the loudest sound */
export type Loudness = number;

/** time between two measurements */
const INTERVAL_MILLISECONDS = 50;

/** samples that are looked at, about the time between two measurements */
const WINDOW = 2048;

/** quietest loudness that is told apart */
export const QUIETEST: Loudness = -90;

const MILLISECONDS = 1000;

/** decibels for ten times the pressure */
const DECIBELS_PER_DECADE = 20;

/**
 * measures how loud a stream is, also while the window is covered
 * @param stream stream with sound
 * @param onMeasure receives the loudest moment and the seconds since the last one
 * @returns way to stop
 */
export function measureSound(
  stream: MediaStream,
  onMeasure: (loudness: Loudness, seconds: number) => void,
): () => void {
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  const samples = new Float32Array(WINDOW);
  let last = performance.now();

  analyser.fftSize = WINDOW;
  context.createMediaStreamSource(stream).connect(analyser);

  const timer = setInterval(() => {
    const now = performance.now();

    analyser.getFloatTimeDomainData(samples);

    const peak = samples.reduce((a, b) => Math.max(a, Math.abs(b)), 0);

    onMeasure(
      Math.max(QUIETEST, DECIBELS_PER_DECADE * Math.log10(peak)),
      (now - last) / MILLISECONDS,
    );
    last = now;
  }, INTERVAL_MILLISECONDS);

  return () => {
    clearInterval(timer);
    void context.close();
  };
}
