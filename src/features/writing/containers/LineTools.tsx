import { IconButton } from '#components/primitives/IconButton';

import { useSession, useSessionStore } from '#session';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Line } from '#film';

/** buttons beside a line */
export type LineToolsProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children'
> & {
  line: Line;
  /** position in the script, counted from 0 */
  index: number;
};

/**
 * offers what else can be done with a line, while the person points at it or works on it
 * @param props props of the component
 * @param props.line line of the script
 * @param props.index its position in the script
 * @returns rendered element
 */
export const LineTools: FC<LineToolsProps> = ({ line, index, ...divProps }) => {
  const { id, heading } = line;
  const count = useSession(({ history }) => history.film.lines.length);
  const { edit } = useSessionStore().getState();

  return (
    <div
      className="
        flex w-[60px] flex-none flex-wrap opacity-0
        group-focus-within:opacity-100
        group-hover:opacity-100
      "
      {...divProps}>
      <IconButton
        disabled={index === 0}
        icon="up"
        label="Move the line up"
        onClick={() => {
          edit([{ type: 'moveLine', line: id, index: index - 1 }]);
        }}
      />
      <IconButton
        disabled={index === count - 1}
        icon="down"
        label="Move the line down"
        onClick={() => {
          edit([{ type: 'moveLine', line: id, index: index + 1 }]);
        }}
      />
      <IconButton
        disabled={heading !== undefined}
        icon="heading"
        label="Begin a scene with this line"
        onClick={() => {
          edit([{ type: 'changeLine', line: id, change: { heading: '' } }]);
        }}
      />
      <IconButton
        icon="trash"
        label="Remove the line"
        onClick={() => {
          edit([{ type: 'removeLine', line: id }]);
        }}
      />
    </div>
  );
};
