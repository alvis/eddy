import { Button } from '#components/primitives/Button';
import {
  estimateSeconds,
  findTake,
  formatClock,
  isOutdated,
  toSeconds,
} from '#film';

import { useFilm, useSessionStore } from '#session';

import { HeadingField } from '../components/HeadingField';
import { LineStatus } from '../components/LineStatus';

import { LineSuggestion } from './LineSuggestion';
import { LineTools } from './LineTools';
import { LineWords } from './LineWords';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Line } from '#film';

/** line of the script with everything that can be done with it */
export type LineItemProps = Omit<ComponentPropsWithoutRef<'li'>, 'children'> & {
  line: Line;
  /** position in the script, counted from 0 */
  index: number;
};

/**
 * lets the person work on one line of the script
 * @param props props of the component
 * @param props.line line to show
 * @param props.index its position in the script
 * @returns rendered element
 */
export const LineItem: FC<LineItemProps> = ({ line, index, ...liProps }) => {
  const { id, text, heading } = line;
  const { film, layout } = useFilm();
  const { edit, openWorkspace, seek } = useSessionStore().getState();
  const takes = film.takes.filter((take) => take.line === id);
  const placed = layout.clips.find(
    ({ clip }) => findTake(film, clip)?.line === id,
  );
  const shown = placed && findTake(film, placed.clip);

  return (
    <li
      className="
        group flex items-start gap-4 border-b border-line py-3
        last:border-b-0
      "
      {...liProps}>
      <span className="w-6 flex-none pt-[5px] text-[12px] text-faint">
        {index + 1}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {heading !== undefined && (
          <HeadingField
            autoFocus={heading === ''}
            heading={heading}
            onWrite={(written) => {
              edit([
                {
                  type: 'changeLine',
                  line: id,
                  change: { heading: written || undefined },
                },
              ]);
            }}
          />
        )}
        <LineWords index={index} line={line} />
        {shown && isOutdated(film, shown) && (
          <div className="flex items-center gap-2 text-[12.5px] text-alert">
            You recorded other words.
            <Button
              icon="record"
              size="small"
              onClick={() => {
                openWorkspace('record', id);
              }}>
              Record it again
            </Button>
          </div>
        )}
        <LineSuggestion line={id} />
      </div>
      <LineStatus
        seconds={
          placed
            ? toSeconds(placed.end - placed.start, film.rate)
            : estimateSeconds(text)
        }
        takes={takes.length}
        time={placed && formatClock(placed.start, film.rate)}
        onRecord={() => {
          openWorkspace('record', id);
        }}
        onShow={() => {
          openWorkspace('edit', id);
          seek(placed!.start);
        }}
      />
      <LineTools index={index} line={line} />
    </li>
  );
};
