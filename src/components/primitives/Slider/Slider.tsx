import type { ComponentPropsWithoutRef, FC } from 'react';

/** slider with its name and value */
export type SliderProps = Omit<
  ComponentPropsWithoutRef<'input'>,
  'onChange' | 'type' | 'value'
> & {
  label: string;
  value: number;
  /** value the way it is read, such as `-6 dB` */
  text?: string;
  /** receives every value while the person slides */
  onSlide: (value: number) => void;
  /** called when the person lets go */
  onRelease?: () => void;
};

/**
 * lets the person set a value by sliding
 * @param props props of the component
 * @param props.label what it is called
 * @param props.value current choice
 * @param props.text value the way it is read
 * @param props.onSlide receives every value on the way
 * @param props.onRelease called when the person lets go
 * @returns rendered element
 */
export const Slider: FC<SliderProps> = ({
  label,
  value,
  text,
  onSlide,
  onRelease,
  ...inputProps
}) => (
  <label className="flex items-center gap-2 text-[13px] text-dim">
    <span className="flex-none">{label}</span>
    <input
      aria-valuetext={text}
      className="slider h-4 w-full min-w-16"
      type="range"
      value={value}
      onChange={(event) => {
        onSlide(event.target.valueAsNumber);
      }}
      onKeyUp={onRelease}
      onPointerUp={onRelease}
      {...inputProps}
    />
    {text !== undefined && (
      <span className="w-14 flex-none text-right text-ink tabular-nums">
        {text}
      </span>
    )}
  </label>
);
