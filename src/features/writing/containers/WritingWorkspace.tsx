import { Button } from '#components/primitives/Button';
import {
  estimateSeconds,
  formatClock,
  listMissingLines,
  toFrames,
} from '#film';

import { useFilm, useSessionStore } from '#session';

import { LineItem } from './LineItem';
import { NextLine } from './NextLine';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** screen for writing the script */
export type WritingWorkspaceProps = Omit<
  ComponentPropsWithoutRef<'main'>,
  'children'
>;

/**
 * shows the script as a page the person writes on
 * @param props props of the component
 * @returns rendered element
 */
export const WritingWorkspace: FC<WritingWorkspaceProps> = (props) => {
  const { film } = useFilm();
  const { openWorkspace } = useSessionStore().getState();
  const { lines, rate } = film;
  const missing = listMissingLines(film);
  const [first] = missing;
  const seconds = lines.reduce(
    (sum, { text }) => sum + estimateSeconds(text),
    0,
  );

  return (
    <main className="flex h-full flex-col" {...props}>
      <header
        className="
          flex h-10 flex-none items-center gap-3 border-b border-line bg-panel
          pr-2.5 pl-5
        ">
        <h1 className="font-semibold">Script</h1>
        {lines.length > 0 && (
          <span className="text-[12.5px] text-dim">
            {lines.length === 1 ? '1 line' : `${lines.length} lines`}, about{' '}
            {formatClock(toFrames(seconds, rate), rate)} to say
          </span>
        )}
        <span className="flex-1" />
        {first && (
          <Button
            icon="record"
            size="small"
            onClick={() => {
              openWorkspace('record', first.id);
            }}>
            {missing.length === 1
              ? 'Record the missing line'
              : `Record ${missing.length} missing lines`}
          </Button>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[860px] px-5 pt-3 pb-16">
          <ol>
            {lines.map((line, index) => (
              <LineItem key={line.id} index={index} line={line} />
            ))}
          </ol>
          <div className="py-4 pr-[236px] pl-10">
            <NextLine />
          </div>
        </div>
      </div>
    </main>
  );
};
