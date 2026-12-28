import { Button } from '#components/primitives/Button';
import { Segments } from '#components/primitives/Segments';
import { Slider } from '#components/primitives/Slider';
import { isSoundTrack, toFrames, toSeconds } from '#film';

import { useDraftEdit } from '../hooks/useDraftEdit';
import { useEditingStore, useFilm } from '../hooks/useEditing';

import type { FC } from 'react';

import type { NewPiece, Place } from '#film';

import type { BenchPartProps } from './Bench';

const PLACES: Array<{ value: Place; label: string }> = [
  { value: 'full', label: 'Whole picture' },
  { value: 'bubble', label: 'Face in a circle' },
  { value: 'left', label: 'Left half' },
  { value: 'right', label: 'Right half' },
  { value: 'corner', label: 'Corner' },
];

/** quietest and loudest level that can be set, in decibels */
const GAIN_LIMITS = { min: -40, max: 12 };

/** longest fade in seconds */
const MAX_FADE = 5;

const FADES = [
  { key: 'fadeIn', label: 'Fade in' },
  { key: 'fadeOut', label: 'Fade out' },
] as const;

/**
 * shows the settings of a screen or a sound
 * @param props props of the component
 * @param props.id thing that is selected
 * @returns rendered element
 */
export const PieceBench: FC<BenchPartProps> = ({ id, ...divProps }) => {
  const { film } = useFilm();
  const { edit } = useEditingStore().getState();
  const { tryEdit, keep } = useDraftEdit();
  const piece = film.pieces.find((candidate) => candidate.id === id)!;
  const source = film.sources.find(({ id: key }) => key === piece.source)!;
  const track = film.tracks.find(({ id: key }) => key === piece.track)!;
  const isSound = isSoundTrack(track);
  const gain = piece.gain ?? (isSound ? 0 : undefined);

  const change = (values: Partial<NewPiece>) =>
    ({ type: 'changePiece', piece: id, change: values }) as const;

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3" {...divProps}>
      {!isSound && (
        <Segments
          label="Place of the screen"
          options={PLACES}
          value={piece.place ?? 'full'}
          onChoose={(place) => {
            edit([change({ place: place as Place })]);
          }}
        />
      )}
      {source.hasSound && gain === undefined && (
        <Button
          icon="sound"
          onClick={() => {
            edit([change({ gain: 0 })]);
          }}>
          Turn its sound on
        </Button>
      )}
      {source.hasSound && gain !== undefined && (
        <>
          <div className="w-64">
            <Slider
              label="Level"
              {...GAIN_LIMITS}
              text={`${gain} dB`}
              value={gain}
              onRelease={keep}
              onSlide={(value) => {
                tryEdit(change({ gain: value }));
              }}
            />
          </div>
          {FADES.map(({ key, label }) => (
            <div key={key} className="w-56">
              <Slider
                label={label}
                max={toFrames(MAX_FADE, film.rate)}
                min={0}
                text={`${toSeconds(piece[key] ?? 0, film.rate).toFixed(1)} s`}
                value={piece[key] ?? 0}
                onRelease={keep}
                onSlide={(value) => {
                  tryEdit(change({ [key]: value }));
                }}
              />
            </div>
          ))}
        </>
      )}
      {!isSound && gain !== undefined && (
        <Button
          variant="quiet"
          onClick={() => {
            edit([change({ gain: undefined })]);
          }}>
          Turn its sound off
        </Button>
      )}
    </div>
  );
};
