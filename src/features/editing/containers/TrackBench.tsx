import { Button } from '#components/primitives/Button';
import { Slider } from '#components/primitives/Slider';
import { isFixedTrack, isSoundTrack } from '#film';

import { useDraftEdit } from '../hooks/useDraftEdit';
import { useEditingStore, useFilm } from '../hooks/useEditing';
import { removeSelection } from '../stores/commands';

import type { FC } from 'react';

import type { BenchPartProps } from './Bench';

/** quietest and loudest level that can be set, in decibels */
const GAIN_LIMITS = { min: -40, max: 12 };

/**
 * shows the settings of a layer
 * @param props props of the component
 * @param props.id thing that is selected
 * @returns rendered element
 */
export const TrackBench: FC<BenchPartProps> = ({ id, ...divProps }) => {
  const { film } = useFilm();
  const store = useEditingStore();
  const { tryEdit, keep } = useDraftEdit();
  const track = film.tracks.find((candidate) => candidate.id === id)!;
  const { name, gain = 0 } = track;

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3" {...divProps}>
      <label className="flex items-center gap-2 text-dim">
        Name
        <input
          className="
            h-[30px] w-48 rounded-[7px] border border-edge bg-ground px-2
            text-ink
          "
          defaultValue={name}
          onBlur={({ target }) => {
            const next = target.value.trim();

            if (next && next !== name) {
              store
                .getState()
                .edit([
                  { type: 'changeTrack', track: id, change: { name: next } },
                ]);
            }
          }}
        />
      </label>
      {isSoundTrack(track) && (
        <div className="w-64">
          <Slider
            label="Level"
            {...GAIN_LIMITS}
            text={`${gain} dB`}
            value={gain}
            onRelease={keep}
            onSlide={(value) => {
              tryEdit({
                type: 'changeTrack',
                track: id,
                change: { gain: value },
              });
            }}
          />
        </div>
      )}
      {!isFixedTrack(track) && (
        <Button
          icon="trash"
          onClick={() => {
            removeSelection(store);
          }}>
          Remove this layer
        </Button>
      )}
    </div>
  );
};
