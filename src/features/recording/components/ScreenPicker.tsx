import { Button } from '#components/primitives/Button';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { ScreenChoice } from '#bridge';

/** screens and windows that can be recorded */
export type ScreenPickerProps = Omit<
  ComponentPropsWithoutRef<'section'>,
  'children'
> & {
  screens: ScreenChoice[];
  onPick: (screen: ScreenChoice) => void;
  onCancel: () => void;
};

/** how the system names whole screens, everything else is a window */
const WHOLE_SCREEN = 'screen:';

/**
 * asks which screen or window is recorded
 * @param props props of the component
 * @param props.screens everything that can be recorded
 * @param props.onPick receives the choice
 * @param props.onCancel records none
 * @returns rendered element
 */
export const ScreenPicker: FC<ScreenPickerProps> = ({
  screens,
  onPick,
  onCancel,
  ...sectionProps
}) => (
  <section
    aria-label="Choose a screen"
    className="
      flex max-h-full w-[460px] max-w-full flex-col gap-3 rounded-[10px] border
      border-edge bg-panel p-4 shadow-xl
    "
    {...sectionProps}>
    <h2 className="text-[15px] font-semibold">What do you want to show?</h2>
    <p className="text-dim">
      Choose a window, and the text you read stays out of the recording. A whole
      screen may show it.
    </p>
    <ul className="flex min-h-0 flex-col gap-1 overflow-y-auto">
      {screens.map((screen) => (
        <li key={screen.id}>
          <button
            className="
              flex w-full items-center justify-between gap-3 rounded-[7px] px-3
              py-2 text-left
              hover:bg-control
            "
            type="button"
            onClick={() => {
              onPick(screen);
            }}>
            <span className="truncate">{screen.name}</span>
            <span className="flex-none text-dim">
              {screen.id.startsWith(WHOLE_SCREEN) ? 'Whole screen' : 'Window'}
            </span>
          </button>
        </li>
      ))}
      {screens.length === 0 && (
        <li className="px-3 py-2 text-dim">
          No window was found. Open what you want to show, then try again.
        </li>
      )}
    </ul>
    <Button className="self-end" onClick={onCancel}>
      Cancel
    </Button>
  </section>
);
