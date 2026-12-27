import { Icon } from '#components/primitives/Icon';

import type { ComponentPropsWithoutRef, FC, ReactNode } from 'react';

import type { TalkStep } from '#assistant';

/** what Eddy did for an answer */
export type StepListProps = Omit<ComponentPropsWithoutRef<'ol'>, 'children'> & {
  steps: TalkStep[];
};

const MARKS: Record<TalkStep['state'], ReactNode> = {
  running: (
    <span className="m-[3px] size-[7px] animate-pulse rounded-full bg-eddy" />
  ),
  done: <Icon className="text-eddy" name="check" size={13} />,
  failed: <Icon className="text-alert" name="close" size={13} />,
  note: null,
};

/** what a mark means, for those who do not see it */
const STATES: Record<TalkStep['state'], string> = {
  running: ', not finished yet',
  done: '',
  failed: ', did not work',
  note: '',
};

/**
 * lists what Eddy did, one line for each step
 * @param props props of the component
 * @param props.steps steps in the order they were done
 * @returns rendered element
 */
export const StepList: FC<StepListProps> = ({ steps, ...listProps }) => (
  <ol
    className="flex flex-col gap-1.5 text-[12.5px] leading-snug"
    {...listProps}>
    {[...steps.entries()].map(([position, { label, state }]) => (
      <li key={position} className="flex items-start gap-2">
        {state === 'note' ? (
          <span className="text-dim">{label}</span>
        ) : (
          <>
            <span className="mt-px flex-none">{MARKS[state]}</span>
            <span className="min-w-0 wrap-break-word">
              {label}
              <span className="sr-only">{STATES[state]}</span>
            </span>
          </>
        )}
      </li>
    ))}
  </ol>
);
