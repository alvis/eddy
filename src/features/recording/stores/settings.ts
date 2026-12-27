/** what is recorded */
export type RecordingKind = 'line' | 'missing' | 'talk' | 'voice';

/** choices that stay the same from film to film */
export interface Settings {
  kind: RecordingKind;
  /** ids of the devices, the usual ones when they are not set */
  camera?: string;
  microphone?: string;
  /** whether only a few words for each line are shown */
  hasPoints: boolean;
  /** height of the letters in pixels */
  textSize: number;
  /** whether the text moves with the voice */
  isFollowing: boolean;
  /** seconds before a recording starts */
  countdown: number;
  /** whether the last position is shown over the camera */
  hasGhost: boolean;
}

/** settings with a name, for people who record in different places */
export interface Setup {
  name: string;
  settings: Settings;
}

/** everything that is remembered */
export interface Remembered {
  settings: Settings;
  setups: Setup[];
}

/** smallest and largest letters that can be read from a chair */
export const TEXT_SIZES = { min: 26, max: 72 };

const DEFAULT_SETTINGS: Settings = {
  kind: 'line',
  hasPoints: false,
  textSize: 46,
  isFollowing: true,
  countdown: 3,
  hasGhost: false,
};

/** name under which the browser keeps the settings */
const KEY = 'eddy-recording';

/**
 * reads what was chosen last time
 * @returns settings, the usual ones where nothing was chosen
 */
export function readSettings(): Remembered {
  const { settings, setups = [] } = JSON.parse(
    localStorage.getItem(KEY) ?? '{}',
  ) as Partial<Remembered>;

  return { settings: { ...DEFAULT_SETTINGS, ...settings }, setups };
}

/**
 * keeps the choices for the next time
 * @param remembered settings to keep
 */
export function writeSettings(remembered: Remembered): void {
  localStorage.setItem(KEY, JSON.stringify(remembered));
}
