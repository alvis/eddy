import { useSession, useSessionStore } from '#session';

import { LineField } from '../components/LineField';

import type { FC } from 'react';

import type { Edit, Line } from '#film';

import type { LineFieldProps } from '../components/LineField';

/** words of a line in the open film */
export type LineWordsProps = Pick<LineFieldProps, 'className'> & {
  line: Line;
  /** position in the script, counted from 0 */
  index: number;
};

/**
 * lets the person write a line of the open film
 * @param props props of the component
 * @param props.line line of the script
 * @param props.index its position in the script
 * @returns rendered element
 */
export const LineWords: FC<LineWordsProps> = ({
  line,
  index,
  ...fieldProps
}) => {
  const { id, text } = line;
  const store = useSessionStore();
  const isCurrent = useSession(
    ({ workspace, line: current }) => workspace === 'write' && current === id,
  );
  const isRecorded = useSession(({ history }) =>
    history.film.takes.some((take) => take.line === id),
  );
  const { edit, openWorkspace } = store.getState();
  const getLines = (): Line[] => store.getState().history.film.lines;

  const split = ([first = '', ...rest]: string[]): void => {
    // Enter before the first word makes room above it
    const isAbove = first === '';
    const added = isAbove ? [''] : rest;
    const position = isAbove ? index : index + 1;
    const change: Edit = {
      type: 'changeLine',
      line: id,
      change: { text: isAbove ? text : first },
    };

    edit([
      change,
      {
        type: 'addLines',
        lines: added.map((words) => ({ text: words })),
        index: position,
      },
    ]);
    openWorkspace('write', getLines()[position + added.length - 1]!.id);
  };

  const remove = (): void => {
    const before = getLines()[index - 1];

    edit([{ type: 'removeLine', line: id }]);
    store.setState({ line: before?.id });
  };

  return (
    <LineField
      aria-label={`Line ${index + 1}`}
      isCurrent={isCurrent}
      text={text}
      onChoose={() => {
        openWorkspace('write', id);
      }}
      // the words of a recording are not lost by accident
      onEmpty={isRecorded ? undefined : remove}
      onSplit={split}
      onWrite={(written) => {
        edit([{ type: 'changeLine', line: id, change: { text: written } }]);
      }}
      {...fieldProps}
    />
  );
};
