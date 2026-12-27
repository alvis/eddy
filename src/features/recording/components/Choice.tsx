import type { ComponentPropsWithoutRef, FC } from 'react';

/** list of which one entry is chosen */
export type ChoiceProps = Omit<
  ComponentPropsWithoutRef<'select'>,
  'children' | 'onChange' | 'value'
> & {
  label: string;
  options: Array<{ value: string; label: string }>;
  value: string;
  onChoose: (value: string) => void;
};

/**
 * lets the person choose one of many
 * @param props props of the component
 * @param props.label what it is called
 * @param props.options everything that can be chosen
 * @param props.value current choice
 * @param props.onChoose receives the new choice
 * @returns rendered element
 */
export const Choice: FC<ChoiceProps> = ({
  label,
  options,
  value,
  onChoose,
  ...selectProps
}) => (
  <label className="
    flex h-7 items-center justify-between gap-3 text-[13px] text-dim
  ">
    <span className="flex-none">{label}</span>
    <select
      className="
        h-7 max-w-[220px] min-w-[140px] truncate rounded-[7px] border
        border-edge bg-ground px-2 text-ink
      "
      value={value}
      onChange={(event) => {
        onChoose(event.target.value);
      }}
      {...selectProps}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  </label>
);
