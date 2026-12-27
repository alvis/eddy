import { Button } from '#components/primitives/Button';

import { useSession, useSessionStore } from '#session';

import { StepList } from '../components/StepList';

import { Offer } from './Offer';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { TalkEntry } from '#assistant';

/** answer that Eddy still works on */
export type WorkingBoxProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children'
> & {
  entry: TalkEntry;
};

/**
 * shows what Eddy does right now and lets the person stop it
 * @param props props of the component
 * @param props.entry answer as far as it goes
 * @returns rendered element
 */
export const WorkingBox: FC<WorkingBoxProps> = ({ entry, ...divProps }) => {
  const { steps, text, suggestions } = entry;
  const thought = useSession((state) => state.thought);
  const { stopThinking } = useSessionStore().getState();
  const written = [text, thought].filter(Boolean).join('\n\n');

  return (
    <div className="flex flex-col gap-2.5" {...divProps}>
      <div
        className="
          flex flex-col gap-2 rounded-[10px] border border-eddy-line
          bg-eddy-panel px-3 py-2.5
        ">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-eddy" role="status">
            Working
          </span>
          <Button icon="stop" size="small" onClick={() => void stopThinking()}>
            Stop
          </Button>
        </div>
        {steps.length > 0 && <StepList steps={steps} />}
      </div>
      {written !== '' && (
        <p
          className="
            text-[13.5px] leading-normal wrap-break-word whitespace-pre-wrap
          "
          dir="auto">
          {written}
        </p>
      )}
      {suggestions.map((suggestion) => (
        <Offer key={suggestion.id} suggestion={suggestion} />
      ))}
    </div>
  );
};
