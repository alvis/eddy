import type { ComponentPropsWithoutRef, FC } from 'react';

/** row of choices of which one is active */
export type SegmentsProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children' | 'onChange'
> & {
  /** says what is chosen */
  label: string;
  options: Array<{ value: string; label: string }>;
  value: string;
  onChoose: (value: string) => void;
};

/**
 * lets the person choose one of a few views
 * @param props props of the component
 * @param props.label what it is called
 * @param props.options everything that can be chosen
 * @param props.value current choice
 * @param props.onChoose receives the new choice
 * @param props.className further classes
 * @returns rendered element
 */
export const Segments: FC<SegmentsProps> = ({
  label,
  options,
  value,
  onChoose,
  className = '',
  ...divProps
}) => (
  <div
    aria-label={label}
    className={`
      flex flex-none gap-px rounded-[7px] bg-ground p-[2px]
      ${className}
    `}
    role="group"
    {...divProps}>
    {options.map((option) => (
      <button
        key={option.value}
        aria-pressed={option.value === value}
        className="
          h-[26px] rounded-[6px] px-[10px] text-[13px] font-semibold
          whitespace-nowrap text-dim
          hover:text-ink
          aria-pressed:bg-ink aria-pressed:text-ground
          aria-pressed:hover:text-ground
        "
        type="button"
        onClick={() => {
          onChoose(option.value);
        }}>
        {option.label}
      </button>
    ))}
  </div>
);
