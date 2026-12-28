import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Loudness, SoundVerdict } from '../capture';

/** loudness of the microphone with what it means */
export type MeterProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'> & {
  loudness: Loudness;
  verdict: SoundVerdict;
};

const BARS = 12;

/** loudness at which the first bar lights up, in decibels */
const FLOOR = -54;

/** share of the bars that warn */
const HIGH = 0.85;

const VERDICTS: Record<SoundVerdict, string> = {
  calm: 'Quiet room.',
  faint: 'Your voice is quiet. Move closer to the microphone.',
  good: 'Good level.',
  loud: 'Too loud. Move back, or turn the microphone down.',
  noisy: 'The room is loud. It will be heard behind your voice.',
  silent: 'No sound arrives. Check the microphone.',
};

/** what has to be put right before a recording is worth it */
const PROBLEMS = new Set<SoundVerdict>(['faint', 'loud', 'noisy', 'silent']);

/**
 * shows how loud the microphone is and whether that is good
 * @param props props of the component
 * @param props.loudness loudness now
 * @param props.verdict what the last seconds mean
 * @returns rendered element
 */
export const Meter: FC<MeterProps> = ({ loudness, verdict, ...divProps }) => {
  const lit = Math.round((1 - loudness / FLOOR) * BARS);

  return (
    <div className="flex min-w-0 items-center gap-3" {...divProps}>
      <span aria-hidden="true" className="flex flex-none gap-[2px]">
        {Array.from({ length: BARS }, (_, index) => (
          <span
            key={index}
            className={`
              h-[18px] w-1 rounded-[1px]
              ${
                index >= lit
                  ? 'bg-control'
                  : index < BARS * HIGH
                    ? 'bg-good'
                    : 'bg-alert'
              }
            `}
          />
        ))}
      </span>
      <span
        className={`
          line-clamp-2
          ${PROBLEMS.has(verdict) ? 'text-alert' : 'text-dim'}
        `}
        role="status">
        {VERDICTS[verdict]}
      </span>
    </div>
  );
};
