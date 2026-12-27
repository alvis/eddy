import { getPlans, useSession, useSessionStore } from '#session';

import { Face } from '../components/Face';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** button that shows and hides Eddy */
export type AssistantToggleProps = Omit<
  ComponentPropsWithoutRef<'button'>,
  'children'
>;

/**
 * shows and hides Eddy, with the number of suggestions that wait
 * @param props props of the component
 * @returns rendered element
 */
export const AssistantToggle: FC<AssistantToggleProps> = (props) => {
  const isOpen = useSession(({ isAssistantOpen }) => isAssistantOpen);
  const count = useSession((state) => getPlans(state).length);
  const { setAssistantOpen } = useSessionStore().getState();

  return (
    <button
      aria-pressed={isOpen}
      className="
        flex h-[30px] items-center gap-1.5 rounded-[7px] pr-2.5 pl-1.5
        font-semibold
        hover:bg-control
        aria-pressed:bg-control
      "
      title={isOpen ? 'Hide Eddy' : 'Show Eddy'}
      type="button"
      onClick={() => {
        setAssistantOpen(!isOpen);
      }}
      {...props}>
      <Face size={18} />
      Eddy
      {count > 0 && (
        <span
          className="
            min-w-[18px] rounded-full bg-eddy px-1 text-[11px]/[18px]
            text-eddy-ink
          ">
          {count}
          <span className="sr-only"> suggestions wait</span>
        </span>
      )}
    </button>
  );
};
