import { Button } from '#components/primitives/Button';
import { formatTime, toFrames } from '#film';

import { useEditing, useEditingStore, useFilm } from '../hooks/useEditing';
import { removeSelection, splitAtPlayhead } from '../stores/commands';
import { dragClipEdge } from '../timeline/gestures';

import type { FC } from 'react';

import type { Side } from '../timeline/gestures';

import type { BenchPartProps } from './Bench';

/** first zoom that is suggested: close enough to notice, far enough to stay calm */
const ZOOM_SCALE = 1.25;
const ZOOM_SECONDS = 3;

/** where a face usually is: in the middle, a little above the center */
const FACE_POSITION = { x: 0.5, y: 0.4 };

const TRIMS: Array<{ label: string; side: Side; delta: number }> = [
  { label: 'Start 1 frame earlier', side: 'start', delta: -1 },
  { label: 'Start 1 frame later', side: 'start', delta: 1 },
  { label: 'End 1 frame earlier', side: 'end', delta: -1 },
  { label: 'End 1 frame later', side: 'end', delta: 1 },
];

/**
 * shows the settings of a clip
 * @param props props of the component
 * @param props.id thing that is selected
 * @returns rendered element
 */
export const ClipBench: FC<BenchPartProps> = ({ id, ...divProps }) => {
  const { film, layout } = useFilm();
  const store = useEditingStore();
  const frame = useEditing((state) => state.frame);
  const { edit, select } = store.getState();
  const { clip, source, start, end } = layout.clips.find(
    ({ clip }) => clip.id === id,
  )!;
  const isUnderPlayhead = frame > start && frame < end;

  return (
    <div className="flex flex-col gap-2.5" {...divProps}>
      <p className="truncate text-dim">
        {source.name}, {formatTime(clip.in, film.rate)} to{' '}
        {formatTime(clip.out, film.rate)}, plays for{' '}
        {formatTime(end - start, film.rate)}
      </p>
      <div className="flex flex-wrap gap-2">
        {TRIMS.map(({ label, side, delta }) => (
          <Button
            key={label}
            onClick={() => {
              edit(dragClipEdge(film, id, { side, delta }));
            }}>
            {label}
          </Button>
        ))}
        <Button
          onClick={() => {
            const from = isUnderPlayhead ? frame : start;
            const length = Math.min(
              toFrames(ZOOM_SECONDS, film.rate),
              end - from,
            );

            edit([
              {
                type: 'addZoom',
                zoom: {
                  clip: id,
                  at: clip.in + from - start,
                  length,
                  scale: ZOOM_SCALE,
                  ...FACE_POSITION,
                },
              },
            ]);

            const zoom = store.getState().history.film.zooms.at(-1);

            select(zoom && { kind: 'zoom', id: zoom.id });
          }}>
          Add a zoom
        </Button>
        <Button
          disabled={!isUnderPlayhead}
          icon="split"
          onClick={() => {
            splitAtPlayhead(store);
          }}>
          Split here
        </Button>
        <Button
          icon="trash"
          onClick={() => {
            removeSelection(store);
          }}>
          Remove
        </Button>
      </div>
    </div>
  );
};
