import { Button } from '#components/primitives/Button';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Line } from '#film';

/** line of the script that is not in the film */
export type MissingLineCardProps = Omit<
  ComponentPropsWithoutRef<'article'>,
  'children'
> & {
  line: Line;
  /** place in the script, counted from 1 */
  number: number;
  /** opens the prompter with this line */
  onRecord: () => void;
};

/**
 * shows a line that waits for its recording
 * @param props props of the component
 * @param props.line line that is shown
 * @param props.number its place in the script
 * @param props.onRecord opens the prompter with this line
 * @returns rendered element
 */
export const MissingLineCard: FC<MissingLineCardProps> = ({
  line,
  number,
  onRecord,
  ...articleProps
}) => (
  <article className="rounded-[8px] px-2.5 pt-2 pb-2.5" {...articleProps}>
    <header className="mb-1 flex h-[18px] items-center gap-2 text-[11.5px]">
      <span className="font-semibold text-dim">Line {number}</span>
      <span className="font-semibold text-alert">Not recorded</span>
    </header>
    <p
      className="font-script text-[15.5px] leading-normal text-pretty text-dim"
      dir="auto">
      {line.text}
    </p>
    <Button
      className="mt-2 bg-alert text-ground"
      icon="record"
      size="small"
      onClick={onRecord}>
      Record this line
    </Button>
  </article>
);
