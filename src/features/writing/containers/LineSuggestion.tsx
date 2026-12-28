import { getPlans, useSession, useSessionStore } from '#session';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** place below a line for what Eddy thinks about it */
export type LineSuggestionProps = Omit<
  ComponentPropsWithoutRef<'button'>,
  'children'
> & {
  /** id of the line */
  line: string;
};

/**
 * shows that Eddy wants to change a line and leads to its suggestion
 * @param props props of the component
 * @param props.line id of the line
 * @returns rendered element, nothing without a suggestion
 */
export const LineSuggestion: FC<LineSuggestionProps> = ({
  line,
  ...buttonProps
}) => {
  const { openSuggestion } = useSessionStore().getState();
  const suggestion = useSession(getPlans).find(({ plan }) =>
    plan?.edits.some((edit) => 'line' in edit && edit.line === line),
  )?.suggestion;

  return (
    suggestion && (
      <button
        className="
          flex max-w-full items-baseline gap-2 self-start rounded-[7px]
          bg-eddy-soft px-2.5 py-1.5 text-left text-[12.5px] text-eddy-text
          hover:brightness-125
        "
        type="button"
        onClick={() => {
          openSuggestion(suggestion.id);
        }}
        {...buttonProps}>
        <span className="flex-none font-semibold">Eddy suggests</span>
        <span className="min-w-0 truncate" dir="auto">
          {suggestion.after ?? suggestion.title}
        </span>
      </button>
    )
  );
};
