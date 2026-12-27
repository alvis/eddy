import { useFilm, useSession } from '#session';

import { Meter } from '../components/Meter';
import { RecordButton } from '../components/RecordButton';
import { findLine } from '../prompter/script';
import { findLead } from '../review/neighbors';
import { isScreenLate } from '../stores/state';
import { useRecording, useRecordingStore } from '../stores/use-recording';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Film } from '#film';

import type { Settings } from '../stores/settings';
import type { Phase } from '../stores/state';

/** loudness, record button and time */
export type ControlBarProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'>;

const SECONDS_PER_MINUTE = 60;

const TENTHS = 10;

/** characters of the seconds with their tenth */
const LONGEST = '00.0'.length;

/** loudness before the microphone is open, in decibels */
const SILENCE = -90;

/** what the button does in each phase */
const LABELS: Record<Phase, string> = {
  idle: 'Record',
  count: 'Start now',
  lead: 'Start now',
  read: 'Stop',
  save: 'Saving',
  review: 'Once more',
  replay: 'Stop playing',
};

/** phases in which a click stops something */
const RUNNING = new Set<Phase>(['read', 'replay']);

/**
 * shows how loud it is and starts or stops the recording
 * @param props props of the component
 * @returns rendered element
 */
export const ControlBar: FC<ControlBarProps> = (props) => {
  const { film } = useFilm();
  const chosen = useSession(({ line }) => line);
  const phase = useRecording((state) => state.phase);
  const settings = useRecording((state) => state.settings);
  const moments = useRecording((state) => state.moments);
  const verdict = useRecording((state) => state.verdict);
  const seconds = useRecording((state) => state.seconds);
  const hasStream = useRecording(({ stream }) => stream !== undefined);
  const isLate = useRecording(isScreenLate);
  const { press } = useRecordingStore().getState();
  const isTalk = settings.kind === 'talk';

  return (
    <div
      className="
        grid h-[75px] flex-none grid-cols-[1fr_auto_1fr] items-center gap-4
        border-t border-line px-4.5
      "
      {...props}>
      <Meter loudness={moments.at(-1) ?? SILENCE} verdict={verdict} />
      <RecordButton
        disabled={!hasStream || isLate || phase === 'save'}
        isRecording={!isTalk}
        isRunning={RUNNING.has(phase)}
        label={isTalk && phase === 'idle' ? 'Start the text' : LABELS[phase]}
        onClick={() => void press()}
      />
      <div className="flex items-center justify-end gap-3">
        <span
          aria-label="Length of the recording"
          className="text-[20px] font-semibold"
          role="timer">
          {formatClock(seconds)}
        </span>
        <span className="text-dim">
          {isLate
            ? 'Opening the screen'
            : describeNext(phase, { film, settings, chosen })}
        </span>
      </div>
    </div>
  );
};

/**
 * writes a length with tenths, which move so one can see that it runs
 * @param seconds length
 * @returns text such as `0:04.2`
 */
function formatClock(seconds: number): string {
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
  const tenths = Math.floor((seconds % SECONDS_PER_MINUTE) * TENTHS);

  return `${minutes}:${(tenths / TENTHS).toFixed(1).padStart(LONGEST, '0')}`;
}

/**
 * says what happens next, so that nobody is surprised
 * @param phase what happens now
 * @param context what is recorded
 * @param context.film film it belongs to
 * @param context.settings choices of the person
 * @param context.chosen line that the person chose
 * @returns short sentence
 */
function describeNext(
  phase: Phase,
  context: { film: Film; settings: Settings; chosen?: string },
): string {
  const { film, settings, chosen } = context;
  const { kind, countdown } = settings;

  if (phase !== 'idle') {
    return PHASE_HINTS[phase];
  }

  const line = findLine(film, chosen);

  if (kind !== 'talk' && line && findLead(film, line.id)) {
    return 'The clip before it plays first';
  }

  return countdown > 0 ? `Starts after ${countdown} seconds` : 'Starts at once';
}

const PHASE_HINTS: Record<Exclude<Phase, 'idle'>, string> = {
  count: 'Space starts now',
  lead: 'Space starts now',
  read: 'Space stops',
  save: 'Saving your take',
  review: '',
  replay: 'Space ends it',
};
