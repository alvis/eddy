import type { ComponentPropsWithoutRef, FC } from 'react';

/** title of the scene that begins with a line */
export type HeadingFieldProps = Omit<
  ComponentPropsWithoutRef<'input'>,
  'defaultValue' | 'onChange' | 'value'
> & {
  heading: string;
  /** receives the title when the person leaves it, empty to take it away */
  onWrite: (heading: string) => void;
};

/**
 * lets the person write the title of a scene
 * @param props props of the component
 * @param props.heading title so far
 * @param props.onWrite receives the title when the person leaves it
 * @returns rendered element
 */
export const HeadingField: FC<HeadingFieldProps> = ({
  heading,
  onWrite,
  ...inputProps
}) => (
  <input
    // another title from Eddy or an undo replaces what is written
    key={heading}
    aria-label="Title of the scene"
    className="
      w-full bg-transparent text-[13px] font-semibold text-dim outline-none
      placeholder:text-faint
      focus:text-ink
    "
    defaultValue={heading}
    dir="auto"
    placeholder="Title of the scene"
    onBlur={({ target }) => {
      onWrite(target.value.trim());
    }}
    onKeyDown={({ key, currentTarget }) => {
      if (key === 'Enter') {
        currentTarget.blur();
      }
    }}
    {...inputProps}
  />
);
