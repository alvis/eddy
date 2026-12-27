import { getPlans, useSession, useSessionStore } from '#session';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** marks where Eddy suggests something */
export type SuggestionFlagsProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children'
> & {
  /** pixels for one frame */
  pixelsPerFrame: number;
};

/**
 * shows a flag with a number at the place of each suggestion that waits
 * @param props props of the component
 * @param props.pixelsPerFrame width of one frame
 * @returns rendered element
 */
export const SuggestionFlags: FC<SuggestionFlagsProps> = ({
  pixelsPerFrame,
  ...divProps
}) => {
  const plans = useSession(getPlans);
  const opened = useSession(({ suggestion }) => suggestion);
  const { openSuggestion } = useSessionStore().getState();

  return (
    <div {...divProps}>
      {plans.map(
        ({ suggestion: { id, number, title }, plan }) =>
          plan && (
            <button
              key={id}
              aria-label={`Suggestion ${number}: ${title}`}
              className={`
                absolute bottom-0 h-4 min-w-4 rounded-[4px_4px_4px_0] bg-eddy
                px-1 text-[11px]/4 font-bold text-eddy-ink
                ${id === opened ? 'z-10 outline-2 outline-white' : ''}
              `}
              style={{ left: plan.frame * pixelsPerFrame }}
              title={title}
              type="button"
              onClick={() => {
                openSuggestion(id);
              }}
              onPointerDown={(event) => {
                // the ruler below would move the playhead
                event.stopPropagation();
              }}>
              {number}
            </button>
          ),
      )}
    </div>
  );
};
