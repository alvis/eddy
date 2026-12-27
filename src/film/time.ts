import type { FrameRate } from './types';

const SECONDS_PER_MINUTE = 60;
const CLOCK_DIGITS = 2;

/**
 * converts frames to seconds
 * @param frames number of frames
 * @param rate frame rate of the film
 * @returns exact duration in seconds
 */
export function toSeconds(frames: number, rate: FrameRate): number {
  return (frames * rate.den) / rate.num;
}

/**
 * converts seconds to the nearest frame
 * @param seconds duration in seconds
 * @param rate frame rate of the film
 * @returns whole number of frames
 */
export function toFrames(seconds: number, rate: FrameRate): number {
  return Math.round((seconds * rate.num) / rate.den);
}

/**
 * writes a position the way editors read it
 * @param frames position in frames
 * @param rate frame rate of the film
 * @returns minutes, seconds and frames, such as `1:04.12`
 */
export function formatTime(frames: number, rate: FrameRate): string {
  const seconds = Math.floor(toSeconds(frames, rate));
  const rest = frames - Math.ceil((seconds * rate.num) / rate.den);

  return [
    `${Math.floor(seconds / SECONDS_PER_MINUTE)}:`,
    String(seconds % SECONDS_PER_MINUTE).padStart(CLOCK_DIGITS, '0'),
    `.${String(rest).padStart(CLOCK_DIGITS, '0')}`,
  ].join('');
}

/**
 * writes a position where a single frame does not matter
 * @param frames position in frames
 * @param rate frame rate of the film
 * @returns minutes and seconds, such as `1:04`
 */
export function formatClock(frames: number, rate: FrameRate): string {
  return formatTime(frames, rate).replace(/\.\d+$/, '');
}
