import { keepAwake } from './awake';
import {
  closeStream,
  listDevices,
  openScreen,
  openStream,
  watchDevices,
} from './devices';
import { measureSound } from './meter';
import { recordStreams } from './recorder';
import { readSound } from './sound-reader';

/** everything the browser does with cameras and microphones */
export const CAPTURE = {
  closeStream,
  keepAwake,
  listDevices,
  measureSound,
  openScreen,
  openStream,
  readSound,
  recordStreams,
  watchDevices,
};

/** way to cameras and microphones, or to an imitation of them */
export type Capture = typeof CAPTURE;

export { Listener } from './listener';

export type { Device, Devices, StreamRequest } from './devices';
export type { SoundVerdict } from './listener';
export type { Loudness } from './meter';
export type { RecordedStream, RunningRecording } from './recorder';
