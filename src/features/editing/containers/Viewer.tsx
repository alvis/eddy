import { Transport } from '../components/Transport';
import { useEditing, useEditingStore, useFilm } from '../hooks/useEditing';
import { useFilmPlayer } from '../hooks/useFilmPlayer';
import { stepToCut } from '../stores/commands';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** picture of the film with its controls */
export type ViewerProps = Omit<ComponentPropsWithoutRef<'section'>, 'children'>;

const PERCENT = 100;

/**
 * shows and plays the film
 * @param props props of the component
 * @returns rendered element
 */
export const Viewer: FC<ViewerProps> = (props) => {
  const hostRef = useFilmPlayer();
  const store = useEditingStore();
  const { film, layout } = useFilm();
  const frame = useEditing((state) => state.frame);
  const isPlaying = useEditing((state) => state.isPlaying);
  const isWaiting = useEditing(({ previews }) =>
    layout.clips.some(({ source }) => previews[source.key] !== 1),
  );
  const { width, height } = film.size;

  return (
    <section
      aria-label="Viewer"
      className="flex min-h-0 flex-1 flex-col bg-ground"
      {...props}>
      <div
        className="
          @container-size flex min-h-0 flex-1 items-center justify-center px-4
          pt-3
        ">
        <div
          aria-label="Picture"
          className="@container relative overflow-hidden rounded-[4px] bg-black"
          style={{
            aspectRatio: `${width} / ${height}`,
            width: `min(100cqw, ${(width / height) * PERCENT}cqh)`,
          }}
          role="group">
          <div ref={hostRef} className="absolute inset-0" />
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
        </div>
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
