import { useEditing, useFilm } from '../hooks/useEditing';

import { ClipBench } from './ClipBench';
import { JoinBench } from './JoinBench';
import { PieceBench } from './PieceBench';
import { TrackBench } from './TrackBench';
import { ZoomBench } from './ZoomBench';

import type { ComponentPropsWithoutRef, FC, ReactElement } from 'react';

import type { Film } from '#film';

import type { Selection } from '../stores/state';

/** settings of what is selected */
export type BenchProps = Omit<ComponentPropsWithoutRef<'section'>, 'children'>;

/** settings of one thing in the timeline */
export type BenchPartProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children' | 'id'
> & {
  /** thing that is selected */
  id: string;
};

const PARTS: Record<Selection['kind'], (id: string) => ReactElement> = {
  clip: (id) => <ClipBench key={id} id={id} />,
  join: (id) => <JoinBench key={id} id={id} />,
  piece: (id) => <PieceBench key={id} id={id} />,
  track: (id) => <TrackBench key={id} id={id} />,
  zoom: (id) => <ZoomBench key={id} id={id} />,
};

/**
 * names what is selected
 * @param film film to look at
 * @param selection thing in the timeline
 * @param selection.kind what kind of thing it is
 * @param selection.id which one it is
 * @returns short title
 */
function getTitle(film: Film, { kind, id }: Selection): string {
  const track = film.tracks.find((candidate) => candidate.id === id);
  const piece = film.pieces.find((candidate) => candidate.id === id);
  const home = film.tracks.find((candidate) => candidate.id === piece?.track);
  const number = film.clips.findIndex((clip) => clip.id === id) + 1;

  const titles: Record<Selection['kind'], string> = {
    clip: `Clip ${number}`,
    join: `Transition from clip ${number - 1} to clip ${number}`,
    piece: `On ${home?.name}`,
    track: `Layer ${track?.name}`,
    zoom: 'Zoom',
  };

  return titles[kind];
}

/**
 * shows the settings of what is selected in the timeline
 * @param props props of the component
 * @returns rendered element
 */
export const Bench: FC<BenchProps> = (props) => {
  const selection = useEditing((state) => state.selection);
  const { film } = useFilm();
  const title = selection ? getTitle(film, selection) : 'Nothing selected';

  return (
    <section
      aria-label={title}
      className="
        flex h-[132px] flex-none flex-col gap-2.5 overflow-y-auto border-t
        border-line bg-panel px-4 py-3
      "
      {...props}>
      <h2 className="font-semibold">{title}</h2>
      {selection ? (
        PARTS[selection.kind](selection.id)
      ) : (
        <p className="text-dim">
          Select a clip, a cut, a screen or a layer to change it.
        </p>
      )}
    </section>
  );
};
