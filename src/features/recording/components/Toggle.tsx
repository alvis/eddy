import type { ComponentPropsWithoutRef, FC } from 'react';

/** switch with its name */
export type ToggleProps = Omit<
  ComponentPropsWithoutRef<'button'>,
  'children' | 'onToggle'
> & {
  label: string;
  isOn: boolean;
  onToggle: (isOn: boolean) => void;
};

/**
 * lets the person turn something on and off
 * @param props props of the component
 * @param props.label what it is called
 * @param props.isOn whether it is on
 * @param props.onToggle receives the new state
 * @returns rendered element
 */
export const Toggle: FC<ToggleProps> = ({
  label,
  isOn,
  onToggle,
  ...buttonProps
}) => (
  <button
    aria-checked={isOn}
    className="
      group flex h-7 w-full items-center justify-between gap-3 text-left
      text-[13px] text-dim
    "
    role="switch"
    type="button"
    onClick={() => {
      onToggle(!isOn);
    }}
    {...buttonProps}>
    {label}
    <span
      className="
        flex h-5 w-9 flex-none rounded-full bg-edge p-[2px] transition-colors
        group-aria-checked:bg-good
      ">
      <span
        className="
          size-4 rounded-full bg-white transition-transform
          group-aria-checked:translate-x-4
        "
      />
    </span>
  </button>
);
