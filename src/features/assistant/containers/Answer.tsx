import { StepList } from '../components/StepList';

import { Offer } from './Offer';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { TalkEntry } from '#assistant';

/** answer of Eddy that is complete */
export type AnswerProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'> & {
  entry: TalkEntry;
};

/**
 * shows what Eddy did, wrote and suggests
 * @param props props of the component
 * @param props.entry answer to show
 * @returns rendered element
 */
export const Answer: FC<AnswerProps> = ({ entry, ...divProps }) => {
  const { steps, text, problem, suggestions } = entry;
  const count = steps.filter(({ state }) => state !== 'note').length;

  return (
    <div className="flex flex-col gap-2.5" {...divProps}>
      {count > 0 && (
        <details className="group">
          <summary
            className="
              cursor-pointer text-[12px] text-dim
              hover:text-ink
            ">
            {count === 1 ? '1 step' : `${count} steps`}
          </summary>
          <StepList
            className="
              mt-2 flex flex-col gap-1.5 rounded-[8px] bg-ground px-3 py-2
              text-[12.5px] leading-snug
            "
            steps={steps}
          />
        </details>
      )}
      {text && (
        <p
          className="
            text-[13.5px] leading-normal wrap-break-word whitespace-pre-wrap
            select-text
          "
          dir="auto">
          {text}
        </p>
      )}
      {problem !== undefined && <p className="text-alert">{problem}</p>}
      {suggestions.map((suggestion) => (
        <Offer key={suggestion.id} suggestion={suggestion} />
      ))}
    </div>
  );
};
