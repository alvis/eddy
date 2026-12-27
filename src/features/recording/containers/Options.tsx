import { useState } from 'react';

import { Button } from '#components/primitives/Button';
import { Segments } from '#components/primitives/Segments';
import { Slider } from '#components/primitives/Slider';
import { listLanguages } from '#film';
import { useFilm, useSessionStore } from '#session';

import { Choice } from '../components/Choice';
import { Toggle } from '../components/Toggle';
import { TEXT_SIZES } from '../stores/settings';
import { useRecording, useRecordingStore } from '../stores/use-recording';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Device } from '../capture';
import type { RecordingKind } from '../stores/settings';

/** choices about the recording */
export type OptionsProps = Omit<
  ComponentPropsWithoutRef<'fieldset'>,
  'children'
>;

const KINDS: Array<{ value: RecordingKind; label: string }> = [
  { value: 'line', label: 'One line' },
  { value: 'missing', label: 'All missing' },
  { value: 'talk', label: 'Live talk' },
  { value: 'voice', label: 'Voice only' },
];

const TEXTS = [
  { value: 'words', label: 'Word for word' },
  { value: 'points', label: 'Points' },
];

const COUNTDOWNS = [
  { value: '0', label: 'None' },
  { value: '3', label: '3 seconds' },
  { value: '5', label: '5 seconds' },
];

/** what is chosen when nothing is */
const NONE = '';

const LANGUAGES = [
  { value: NONE, label: 'Found from the text' },
  ...listLanguages().map(({ code, name }) => ({ value: code, label: name })),
];

const ROW = 'grid grid-cols-2 gap-x-9 gap-y-1';

/**
 * shows what can be chosen before a recording
 * @param props props of the component
 * @returns rendered element
 */
export const Options: FC<OptionsProps> = (props) => {
  const [isOpen, setIsOpen] = useState(false);
  const { film } = useFilm();
  const { edit } = useSessionStore().getState();
  const store = useRecordingStore();
  const settings = useRecording((state) => state.settings);
  const devices = useRecording((state) => state.devices);
  const screen = useRecording((state) => state.screen);
  const deafness = useRecording((state) => state.deafness);
  const isBusy = useRecording(
    ({ phase }) => phase !== 'idle' && phase !== 'review',
  );
  const { changeSettings, offerScreens, recordScreen } = store.getState();
  const { kind, hasPoints, textSize, isFollowing } = settings;

  return (
    <fieldset
      className="
        flex flex-none flex-col gap-1.5 border-t border-line px-4.5 py-2.5
        disabled:opacity-50
      "
      disabled={isBusy}
      {...props}>
      <legend className="sr-only">Recording settings</legend>
      <div className="mb-1 flex items-center justify-between">
        <Segments
          label="What to record"
          options={KINDS}
          value={kind}
          onChoose={(value) => {
            changeSettings({ kind: value as RecordingKind });
          }}
        />
        <Button
          aria-expanded={isOpen}
          size="small"
          variant="quiet"
          onClick={() => {
            setIsOpen(!isOpen);
          }}>
          {isOpen ? 'Fewer settings' : 'More settings'}
        </Button>
      </div>
      <div className={ROW}>
        <div className="flex items-center justify-between text-dim">
          On the prompter
          <Segments
            label="On the prompter"
            options={TEXTS}
            value={hasPoints ? 'points' : 'words'}
            onChoose={(value) => {
              changeSettings({ hasPoints: value === 'points' });
            }}
          />
        </div>
        <Choice
          label="Language"
          options={LANGUAGES}
          value={film.language ?? NONE}
          onChoose={(language) => {
            edit([{ type: 'setLanguage', language: language || undefined }]);
          }}
        />
        <Slider
          label="Text size"
          max={TEXT_SIZES.max}
          min={TEXT_SIZES.min}
          value={textSize}
          onSlide={(value) => {
            changeSettings({ textSize: value });
          }}
        />
        <Toggle
          isOn={isFollowing && !hasPoints}
          label={
            deafness === undefined
              ? 'Text follows your voice'
              : 'Text follows the pace of your voice'
          }
          title={deafness}
          onToggle={(value) => {
            changeSettings({ isFollowing: value, hasPoints: false });
          }}
        />
        <Choice
          label="Camera"
          options={nameDevices(devices.cameras)}
          value={settings.camera ?? NONE}
          onChoose={(camera) => {
            changeSettings({ camera });
          }}
        />
        <Toggle
          isOn={screen !== undefined}
          label={
            screen ? `Also records ${screen.name}` : 'Also record a screen'
          }
          onToggle={(isOn) => void (isOn ? offerScreens() : recordScreen())}
        />
      </div>
      {isOpen && <MoreOptions />}
    </fieldset>
  );
};

/**
 * shows what is rarely changed
 * @returns rendered element
 */
const MoreOptions: FC = () => {
  const [name, setName] = useState('');
  const settings = useRecording((state) => state.settings);
  const setups = useRecording((state) => state.setups);
  const devices = useRecording((state) => state.devices);
  const isApart = useRecording(({ popup }) => popup !== undefined);
  const { changeSettings, saveSetup, setApart } =
    useRecordingStore().getState();

  return (
    <div className={ROW}>
      <Choice
        label="Microphone"
        options={nameDevices(devices.microphones)}
        value={settings.microphone ?? NONE}
        onChoose={(microphone) => {
          changeSettings({ microphone });
        }}
      />
      <Toggle
        isOn={isApart}
        label="Text in its own window"
        onToggle={setApart}
      />
      <div className="flex items-center justify-between text-dim">
        Countdown
        <Segments
          label="Countdown"
          options={COUNTDOWNS}
          value={String(settings.countdown)}
          onChoose={(value) => {
            changeSettings({ countdown: Number(value) });
          }}
        />
      </div>
      <Toggle
        isOn={settings.hasGhost}
        label="Show how I sat last time"
        onToggle={(hasGhost) => {
          changeSettings({ hasGhost });
        }}
      />
      <Choice
        label="Set-up"
        options={[
          { value: NONE, label: 'Choose a set-up' },
          ...setups.map((setup) => ({ value: setup.name, label: setup.name })),
        ]}
        value={NONE}
        onChoose={(chosen) => {
          changeSettings(
            setups.find((setup) => setup.name === chosen)!.settings,
          );
        }}
      />
      <div className="flex items-center gap-2">
        <input
          aria-label="Name of the set-up"
          className="
            h-7 min-w-0 flex-1 rounded-[7px] border border-edge bg-ground px-2
            placeholder:text-faint
          "
          placeholder="Save these settings as"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        <Button
          disabled={!name.trim()}
          size="small"
          onClick={() => {
            saveSetup(name.trim());
            setName('');
          }}>
          Save
        </Button>
      </div>
    </div>
  );
};

/**
 * lists devices for a choice
 * @param devices cameras or microphones
 * @returns options, the first one takes what the system uses
 */
function nameDevices(
  devices: Device[],
): Array<{ value: string; label: string }> {
  return [
    { value: NONE, label: 'The usual one' },
    ...devices.map(({ id, name }) => ({ value: id, label: name })),
  ];
}
