import { Button } from '#components/primitives/Button';
import { formatTime } from '#film';
import { useFilm, useSession, useSessionStore } from '#session';
import { searchFootage } from '#speech';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** moments that fit to a question */
export type FootageSearchProps = Omit<
  ComponentPropsWithoutRef<'ul'>,
  'children'
> & {
  /** what is looked for */
  query: string;
};

/**
 * shows moments of the footage in which something is said or seen
 * @param props props of the component
 * @param props.query what is looked for
 * @returns rendered element
 */
export const FootageSearch: FC<FootageSearchProps> = ({
  query,
  ...ulProps
}) => {
  const { film } = useFilm();
  const { addToFilm } = useSessionStore().getState();
  const transcripts = useSession((state) => state.transcripts);
  const found = searchFootage(film, transcripts, { query });
  const face = film.tracks.find(({ kind }) => kind === 'face')!.id;

  return (
    <ul
      aria-label="Moments found"
      className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 pb-3"
      {...ulProps}>
      {found.map(({ source, kind, text, ...range }) => (
        <li
          key={`${source.id} ${kind} ${range.in}`}
          className="
            flex items-start gap-2.5 rounded-[8px] p-2
            hover:bg-raised
          ">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p
              className={
                kind === 'said'
                  ? 'font-script text-[13.5px] leading-snug'
                  : 'text-[13px] leading-snug'
              }
              dir="auto">
              {text}
            </p>
            <span className="text-[11.5px] text-dim">
              {kind === 'said' ? 'Said' : 'Seen'} in {source.name},{' '}
              {formatTime(range.in, film.rate).replace(/\.\d+$/, '')}
            </span>
          </div>
          {source.kind !== 'audio' && (
            <Button
              size="small"
              title="Add it at the cut beside the playhead"
              onClick={() => {
                addToFilm(source.id, {
                  track: face,
                  range: { in: range.in, out: range.out },
                });
              }}>
              Add
            </Button>
          )}
        </li>
      ))}
      {found.length === 0 && (
        <li className="p-3 leading-relaxed text-dim">
          Nothing fits. Try other words, or listen to more of your files first.
        </li>
      )}
    </ul>
  );
};
