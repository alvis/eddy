/** camera or microphone that can be chosen */
export interface Device {
  id: string;
  name: string;
}

/** devices that are plugged in now */
export interface Devices {
  cameras: Device[];
  microphones: Device[];
}

/** what a stream is made of */
export interface StreamRequest {
  /** id of the camera, none to record a voice only */
  camera?: string;
  /** id of the microphone */
  microphone?: string;
  /** whether a camera is needed at all */
  hasPicture: boolean;
  size: { width: number; height: number };
  /** pictures in a second */
  rate: number;
}

/** sound as it is, because calls would change a voice that is recorded */
const PURE_SOUND = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
};

/** ids of the browser for whatever the system uses, which is listed as itself too */
const ALIASES = new Set(['', 'communications', 'default']);

/**
 * lists cameras and microphones, which have names once one of them was opened
 * @returns devices in the order of the system
 */
export async function listDevices(): Promise<Devices> {
  const devices = await navigator.mediaDevices.enumerateDevices();
  const pick = (kind: MediaDeviceKind): Device[] =>
    devices
      .filter((device) => device.kind === kind && !ALIASES.has(device.deviceId))
      .map(({ deviceId, label }) => ({ id: deviceId, name: label }));

  return { cameras: pick('videoinput'), microphones: pick('audioinput') };
}

/**
 * opens camera and microphone
 * @param request what is needed
 * @returns stream with sound, and with a picture unless only a voice is wanted
 */
export async function openStream(request: StreamRequest): Promise<MediaStream> {
  const { camera, microphone, hasPicture, size, rate } = request;

  return navigator.mediaDevices.getUserMedia({
    // a device that is gone is replaced by the usual one
    audio: { ...PURE_SOUND, deviceId: { ideal: microphone } },
    video: hasPicture && {
      deviceId: { ideal: camera },
      width: { ideal: size.width },
      height: { ideal: size.height },
      frameRate: { ideal: rate },
    },
  });
}

/**
 * opens the screen that was chosen before
 * @returns stream with a picture only
 */
export async function openScreen(): Promise<MediaStream> {
  return navigator.mediaDevices.getDisplayMedia({ audio: false, video: true });
}

/**
 * lets go of the devices of a stream, so their lights go out
 * @param stream stream that is not needed any more
 */
export function closeStream(stream?: MediaStream): void {
  for (const track of stream?.getTracks() ?? []) {
    track.stop();
  }
}

/**
 * tells when a camera or a microphone comes or goes
 * @param onChange called after every change
 * @returns way to stop
 */
export function watchDevices(onChange: () => void): () => void {
  navigator.mediaDevices.addEventListener('devicechange', onChange);

  return () => {
    navigator.mediaDevices.removeEventListener('devicechange', onChange);
  };
}
