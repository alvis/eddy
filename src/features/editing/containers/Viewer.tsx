import { FilmPicture } from '#playback';
import { useSession, useSessionStore, useFilm, stepToCut } from '#session';

import { Transport } from '../components/Transport';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** picture of the film with its controls */
export type ViewerProps = Omit<ComponentPropsWithoutRef<'section'>, 'children'>;

/**
 * shows and plays the film
 * @param props props of the component
 * @returns rendered element
 */
export const Viewer: FC<ViewerProps> = (props) => {
  const store = useSessionStore();
  const { film, layout } = useFilm();
  const frame = useSession((state) => state.frame);
  const isPlaying = useSession((state) => state.isPlaying);
  const isWaiting = useSession(({ previews }) =>
    layout.clips.some(({ source }) => previews[source.key] !== 1),
  );

  return (
    <section
      aria-label="Viewer"
      className="flex min-h-0 flex-1 flex-col bg-ground"
      {...props}>
      <div className="min-h-0 flex-1 px-4 pt-3">
        <FilmPicture>
          {(layout.frames === 0 || isWaiting) && (
            <p
              className="
                absolute inset-x-0 bottom-0 z-50 p-4 text-center text-dim
              ">
              {isWaiting
                ? 'Getting your footage ready to play'
                : 'Add footage from the library to begin'}
            </p>
          )}
        </FilmPicture>
      </div>
      <Transport
        frame={frame}
        frames={layout.frames}
        isPlaying={isPlaying}
        rate={film.rate}
        onStep={(direction) => {
          stepToCut(store, direction);
        }}
        onToggle={() => {
          store.getState().setPlaying(!isPlaying);
        }}
      />
    </section>
  );
};
