import { Button } from '#components/primitives/Button';
import { formatTime } from '#film';

import { useFilm, useSessionStore } from '#session';

import { WordRow } from '../components/WordRow';

import { ListenControl } from './ListenControl';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Passage } from '#speech';

import type { WordRowProps } from '../components/WordRow';

/** part of the film in which one thing is said */
export type PassageCardProps = Omit<
  ComponentPropsWithoutRef<'article'>,
  'children'
> &
  Pick<WordRowProps, 'current' | 'marked' | 'offset'> & {
    passage: Passage;
    /** whether Eddy wants to change something here */
    hasSuggestion: boolean;
  };

/**
 * shows a part of the film with the words that are said
 * @param props props of the component
 * @param props.passage part of the film
 * @param props.offset position of its first word in the script
 * @param props.marked marked words of the script
 * @param props.current word at the playhead
 * @param props.hasSuggestion whether Eddy wants to change something here
 * @returns rendered element
 */
export const PassageCard: FC<PassageCardProps> = ({
  passage,
  offset,
  marked,
  current,
  hasSuggestion,
  ...articleProps
}) => {
  const { film } = useFilm();
  const { seek, openWorkspace } = useSessionStore().getState();
  const { line, start, source, words, isOutdated, isRead } = passage;
  const last = offset + words.length - 1;
  const isWithin = (position?: number): boolean =>
    position !== undefined && position >= offset && position <= last;
  const isTouched =
    marked !== undefined && marked.first <= last && marked.last >= offset;

  return (
    <article className="rounded-[8px] px-2.5 pt-2 pb-2.5" {...articleProps}>
      <header className="mb-1 flex h-[18px] items-center gap-2 text-[11.5px]">
        <button
          aria-label={`Go to ${formatTime(start, film.rate)}`}
          className="
            text-faint
            hover:text-ink
          "
          type="button"
          onClick={() => {
            seek(start);
          }}>
          {formatTime(start, film.rate).replace(/\.\d+$/, '')}
        </button>
        <span className="min-w-0 truncate font-semibold text-dim">
          {line ? `Line ${film.lines.indexOf(line) + 1}` : source.name}
        </span>
        <span className="flex-1" />
        {hasSuggestion && (
          <span
            className="
              flex h-[18px] items-center rounded-full bg-eddy px-2 text-[11px]
              font-semibold text-eddy-ink
            ">
            Eddy
          </span>
        )}
      </header>
      {words.length > 0 ? (
        <WordRow
          current={isWithin(current) ? current : undefined}
          marked={isTouched ? marked : undefined}
          offset={offset}
          words={words}
        />
      ) : (
        <p className="text-dim">
          {isRead ? 'Nobody speaks here.' : 'Nobody has listened to this yet.'}
        </p>
      )}
      {!isRead && <ListenControl className="mt-2" source={source} />}
      {isOutdated && (
        <div className="mt-2 flex flex-col gap-2 border-l-2 border-alert pl-3">
          <span className="text-[12px] font-semibold text-alert">
            The line has other words now
          </span>
          <p className="font-script text-[15px] leading-normal" dir="auto">
            {line!.text}
          </p>
          <Button
            className="self-start"
            icon="record"
            size="small"
            onClick={() => {
              openWorkspace('record', line!.id);
            }}>
            Record it again
          </Button>
        </div>
      )}
    </article>
  );
};
