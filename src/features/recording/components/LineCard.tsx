import { IconButton } from '#components/primitives/IconButton';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Line } from '#film';

/** line of the script in the list */
export type LineCardProps = Omit<ComponentPropsWithoutRef<'li'>, 'children'> & {
  line: Line;
  /** position in the script, from 1 */
  number: number;
  /** takes that were recorded for it */
  takes: number;
  isInFilm: boolean;
  isCurrent: boolean;
  isDisabled: boolean;
  onChoose: () => void;
  onChange: () => void;
};

/**
 * shows a line and how far it is recorded
 * @param props props of the component
 * @param props.line line of the script
 * @param props.number position in the script
 * @param props.takes takes that were recorded for it
 * @param props.isInFilm whether the film has one of them
 * @param props.isCurrent whether it is on the prompter
 * @param props.isDisabled whether another line cannot be chosen now
 * @param props.onChoose puts it on the prompter
 * @param props.onChange opens it for changes
 * @returns rendered element
 */
export const LineCard: FC<LineCardProps> = ({
  line,
  number,
  takes,
  isInFilm,
  isCurrent,
  isDisabled,
  onChoose,
  onChange,
  ...liProps
}) => (
  <li
    className={`
      group relative rounded-[8px]
      ${isCurrent ? 'bg-control' : 'hover:bg-raised'}
    `}
    {...liProps}>
    <button
      aria-current={isCurrent}
      className="
        flex w-full flex-col gap-1 rounded-[8px] px-2.5 py-2 text-left
        disabled:opacity-60
      "
      disabled={isDisabled && !isCurrent}
      type="button"
      onClick={onChoose}>
      <span className="flex justify-between text-[12px] text-dim">
        Line {number}
        <span
          className={`
            font-semibold
            ${isInFilm ? '' : 'text-alert'}
            ${isCurrent ? 'pr-7' : ''}
          `}>
          {describeTakes(takes, isInFilm)}
        </span>
      </span>
      <span
        className="line-clamp-2 font-script text-[14px] leading-[1.35]"
        dir="auto">
        {line.text}
      </span>
    </button>
    {isCurrent && (
      <IconButton
        className="absolute top-1 right-1 size-6"
        icon="edit"
        label="Change the words"
        size={14}
        onClick={onChange}
      />
    )}
  </li>
);

/**
 * says how far a line is
 * @param takes takes that were recorded for it
 * @param isInFilm whether the film has one of them
 * @returns short text
 */
function describeTakes(takes: number, isInFilm: boolean): string {
  const count = takes === 1 ? '1 take' : `${takes} takes`;

  return isInFilm ? count : takes === 0 ? 'Missing' : `${count}, none used`;
}
