import { Button } from '#components/primitives/Button';

import { useEditing, useEditingStore, useFilm } from '../hooks/useEditing';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** helpers that edit the film */
export type HelpersProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'>;

/**
 * shows what can be done for the person
 * @param props props of the component
 * @returns rendered element
 */
export const Helpers: FC<HelpersProps> = (props) => {
  const { film } = useFilm();
  const { cutPauses } = useEditingStore().getState();
  const isReady = useEditing(({ levels }) =>
    film.clips.some(({ source: id }) =>
      film.sources.some((source) => source.id === id && levels[source.key]),
    ),
  );

  return (
    <div className="flex flex-col gap-3 p-3" {...props}>
      <article className="flex flex-col gap-2 rounded-[10px] bg-raised p-3">
        <h3 className="font-semibold">Cut the pauses</h3>
        <p className="leading-relaxed text-dim">
          Takes out silence longer than 0.7 seconds and leaves a breath around
          every sentence. It listens on this Mac, so nothing is sent anywhere.
        </p>
        <Button className="self-start" disabled={!isReady} onClick={cutPauses}>
          Cut the pauses
        </Button>
      </article>
      <p className="px-1 leading-relaxed text-faint">
        More helpers arrive together with Eddy.
      </p>
    </div>
  );
};
