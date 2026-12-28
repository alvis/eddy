import { useState } from 'react';

import { Button } from '#components/primitives/Button';
import { Icon } from '#components/primitives/Icon';

import { useSession, useSessionStore, useFilm } from '#session';

import { SourceCard } from '../components/SourceCard';

import { FootageSearch } from './FootageSearch';
import { ListenControl } from './ListenControl';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Film, Source, Track } from '#film';

/** files of the film */
export type LibraryProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'>;

/** layers each kind of file can go to */
const PLACES: Record<Source['kind'], Array<Track['kind']>> = {
  video: ['face', 'screen'],
  image: ['screen', 'face'],
  audio: ['music', 'effect'],
};

/**
 * shows the files of the film and imports more
 * @param props props of the component
 * @returns rendered element
 */
export const Library: FC<LibraryProps> = (props) => {
  const { film } = useFilm();
  const store = useSessionStore();
  const previews = useSession((state) => state.previews);
  const importing = useSession((state) => state.importing);
  const { chooseFootage, addToFilm } = store.getState();
  const [query, setQuery] = useState('');

  return (
    <div className="flex min-h-0 flex-1 flex-col" {...props}>
      <div className="flex-none p-3">
        <Button
          className="w-full"
          icon="plus"
          onClick={() => void chooseFootage()}>
          Import files
        </Button>
        {film.sources.length > 0 && (
          <label
            className="
              mt-2.5 flex h-[34px] items-center gap-2 rounded-[8px] border
              border-edge bg-ground px-2.5 text-dim
              focus-within:border-dim
            ">
            <Icon name="search" />
            <input
              aria-label="Search what is said or seen"
              className="min-w-0 flex-1 bg-transparent outline-none"
              placeholder="Search what is said or seen"
              type="search"
              value={query}
              onChange={({ target }) => {
                setQuery(target.value);
              }}
            />
          </label>
        )}
      </div>
      {query.trim() === '' ? (
        <ul
          aria-label="Footage"
          className="
            flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2 pb-3
          ">
          {film.sources.map((source) => (
            <SourceCard
              key={source.id}
              isUsed={isUsed(film, source.id)}
              places={findPlaces(film, source)}
              rate={film.rate}
              share={previews[source.key] ?? 0}
              source={source}
              onAdd={(track) => {
                addToFilm(source.id, {
                  track,
                  frame: getPosition(film, track, store.getState().frame),
                });
              }}>
              {previews[source.key] === 1 && <ListenControl source={source} />}
            </SourceCard>
          ))}
          {importing.map((path) => (
            <li key={path} className="truncate p-2 text-dim">
              Reading {path.split('/').at(-1)}
            </li>
          ))}
          {film.sources.length + importing.length === 0 && (
            <li
              className="
                m-2 rounded-[8px] border border-dashed border-edge p-6
                text-center text-dim
              ">
              Drop recordings, screens, pictures or music here. The files stay
              where they are.
            </li>
          )}
        </ul>
      ) : (
        <FootageSearch query={query} />
      )}
    </div>
  );
};

/**
 * tells whether a source is part of the film
 * @param film film to look at
 * @param id source to find
 * @returns whether a clip or piece uses it
 */
function isUsed(film: Film, id: string): boolean {
  return [...film.clips, ...film.pieces].some(({ source }) => source === id);
}

/**
 * finds the layers a source can be added to
 * @param film film to look at
 * @param source source to add
 * @returns first layer of each kind that fits
 */
function findPlaces(
  film: Film,
  source: Source,
): Array<{ track: string; label: string }> {
  return PLACES[source.kind]
    .map((kind) => film.tracks.find((track) => track.kind === kind))
    .filter((track) => track !== undefined)
    .map(({ id, name }) => ({ track: id, label: name }));
}

/**
 * decides where a source goes that is added with a button
 * @param film film to look at
 * @param track layer that receives it
 * @param frame position of the playhead
 * @returns end of the main lane, or the playhead for other layers
 */
function getPosition(film: Film, track: string, frame: number): number {
  const isFace = film.tracks.some(
    ({ id, kind }) => id === track && kind === 'face',
  );

  return isFace ? Infinity : frame;
}
