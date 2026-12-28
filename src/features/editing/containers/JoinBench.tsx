import { Segments } from '#components/primitives/Segments';
import { Slider } from '#components/primitives/Slider';
import { toFrames, toSeconds } from '#film';

import { useDraftEdit } from '../hooks/useDraftEdit';
import { useEditingStore, useFilm } from '../hooks/useEditing';

import type { FC } from 'react';

import type { Join } from '#film';

import type { BenchPartProps } from './Bench';

const NONE = 'none';

const KINDS: Array<{ value: Join['kind'] | typeof NONE; label: string }> = [
  { value: NONE, label: 'Straight cut' },
  { value: 'dissolve', label: 'Dissolve' },
  { value: 'push', label: 'Push' },
  { value: 'wipe', label: 'Wipe' },
  { value: 'zoom', label: 'Zoom' },
  { value: 'blur', label: 'Blur' },
  { value: 'black', label: 'Through black' },
  { value: 'white', label: 'Through white' },
];

/** length of a new transition, and the longest one, in seconds */
const DEFAULT_SECONDS = 0.5;
const MAX_SECONDS = 2;

/** shortest transition that is still seen as one, in frames */
const MIN_FRAMES = 4;

/**
 * shows the transition at a cut
 * @param props props of the component
 * @param props.id thing that is selected
 * @returns rendered element
 */
export const JoinBench: FC<BenchPartProps> = ({ id, ...divProps }) => {
  const { film } = useFilm();
  const { edit } = useEditingStore().getState();
  const { tryEdit, keep } = useDraftEdit();
  const join = film.clips.find((clip) => clip.id === id)?.join;

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3" {...divProps}>
      <Segments
        label="Kind of transition"
        options={KINDS}
        value={join?.kind ?? NONE}
        onChoose={(value) => {
          const kind = value as (typeof KINDS)[number]['value'];
          const frames = join?.frames ?? toFrames(DEFAULT_SECONDS, film.rate);

          edit([
            {
              type: 'setJoin',
              clip: id,
              join: kind === NONE ? undefined : { kind, frames },
            },
          ]);
        }}
      />
      {join && (
        <div className="w-64">
          <Slider
            label="Length"
            max={toFrames(MAX_SECONDS, film.rate)}
            min={MIN_FRAMES}
            text={`${toSeconds(join.frames, film.rate).toFixed(2)} s`}
            value={join.frames}
            onRelease={keep}
            onSlide={(frames) => {
              tryEdit({ type: 'setJoin', clip: id, join: { ...join, frames } });
            }}
          />
        </div>
      )}
    </div>
  );
};
