import { useState } from 'react';

import { getPreviewUrl, PREVIEW_FILES, STRIP_COLUMNS } from '#bridge';
import { Button } from '#components/primitives/Button';
import { Icon } from '#components/primitives/Icon';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { FilmSummary } from '#bridge';

/** films on this computer */
export type FilmListProps = Omit<
  ComponentPropsWithoutRef<'main'>,
  'children'
> & {
  films: FilmSummary[];
  onOpen: (id: string) => void;
  onCreate: (name: string) => void;
};

const SECONDS_PER_MINUTE = 60;

const PERCENT = 100;

const DATE_FORMAT = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

/**
 * writes a length the way people read it
 * @param seconds length with its fraction
 * @returns minutes and seconds such as `1:04`
 */
function formatLength(seconds: number): string {
  const whole = Math.round(seconds);
  const rest = String(whole % SECONDS_PER_MINUTE).padStart(2, '0');

  return `${Math.floor(whole / SECONDS_PER_MINUTE)}:${rest}`;
}

/**
 * shows all films and starts a new one
 * @param props props of the component
 * @param props.films films on this computer
 * @param props.onOpen opens a film
 * @param props.onCreate starts a film with a name
 * @returns rendered element
 */
export const FilmList: FC<FilmListProps> = ({
  films,
  onOpen,
  onCreate,
  ...mainProps
}) => {
  const [name, setName] = useState('');

  return (
    <main
      className="
        mx-auto flex size-full max-w-[1080px] flex-col gap-8 overflow-y-auto
        px-8 py-12
      "
      {...mainProps}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          onCreate(name.trim());
        }}>
        <label className="text-[28px] font-semibold" htmlFor="film-name">
          What are you making?
        </label>
        <div className="flex gap-2">
          <input
            className="
              h-10 min-w-0 flex-1 rounded-[9px] border border-edge bg-panel px-3
              text-[15px]
              placeholder:text-faint
            "
            id="film-name"
            placeholder="Name of the film"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
            }}
          />
          <Button
            disabled={!name.trim()}
            size="large"
            type="submit"
            variant="primary">
            New film
          </Button>
        </div>
      </form>

      <section aria-labelledby="films-title" className="flex flex-col gap-3">
        <h2 className="font-semibold text-dim" id="films-title">
          Your films
        </h2>
        {films.length === 0 && (
          <p className="text-dim">
            Nothing here yet. Films stay in a folder on this Mac.
          </p>
        )}
        <ul
          aria-label="Films"
          className="grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-4">
          {films.map((film) => (
            <li key={film.id}>
              <button
                className="
                  flex w-full flex-col gap-2 rounded-[10px] p-2 text-left
                  hover:bg-raised
                "
                type="button"
                onClick={() => {
                  onOpen(film.id);
                }}>
                <span
                  className="
                    relative flex aspect-video w-full items-center
                    justify-center overflow-hidden rounded-[7px] bg-raised
                    text-faint
                  ">
                  <Icon name="film" size={26} />
                  {film.cover && (
                    <span
                      className="absolute inset-0 bg-no-repeat"
                      style={{
                        backgroundImage: `url(${getPreviewUrl(film.cover, PREVIEW_FILES.strip)})`,
                        backgroundSize: `${STRIP_COLUMNS * PERCENT}% auto`,
                      }}
                    />
                  )}
                </span>
                <span className="truncate font-semibold">{film.name}</span>
                <span className="text-dim">
                  {formatLength(film.seconds)}, changed{' '}
                  {DATE_FORMAT.format(film.changedAt)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
};
