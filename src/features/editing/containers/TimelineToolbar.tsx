import { Button } from '#components/primitives/Button';
import { IconButton } from '#components/primitives/IconButton';
import { Slider } from '#components/primitives/Slider';
import { toSeconds } from '#film';

import { useEditing, useEditingStore, useFilm } from '../hooks/useEditing';
import { removeSelection, splitAtPlayhead } from '../stores/commands';
import { SCALE_LIMITS } from '../stores/view-actions';
import { HEADER_WIDTH } from '../timeline/lanes';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { NewTrack } from '#film';

/** tools above the timeline */
export type TimelineToolbarProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children'
>;

/** layers that a film can have more than once */
const NEW_TRACKS: NewTrack[] = [
  { kind: 'screen', name: 'Screen' },
  { kind: 'effect', name: 'Effects' },
  { kind: 'room', name: 'Room sound' },
  { kind: 'music', name: 'Music' },
];

/** space after the film when all of it is shown, in pixels */
const FIT_MARGIN = 60;

/** steps of the zoom slider, which grows evenly to the eye */
const SCALE_STEP = 0.01;

/**
 * shows the tools that change the timeline
 * @param props props of the component
 * @returns rendered element
 */
export const TimelineToolbar: FC<TimelineToolbarProps> = (props) => {
  const { film, layout } = useFilm();
  const store = useEditingStore();
  const done = useEditing(({ history }) => history.done.at(-1)?.label);
  const undone = useEditing(({ history }) => history.undone.at(-1)?.label);
  const scale = useEditing((state) => state.scale);
  const hasSelection = useEditing(({ selection }) => selection !== undefined);
  const { undo, redo, edit, setScale } = store.getState();

  return (
    <div
      className="
        flex h-10 flex-none items-center gap-2 border-y border-line bg-panel
        px-3
      "
      {...props}>
      <IconButton
        disabled={layout.frames === 0}
        icon="split"
        label="Split at the playhead (S)"
        onClick={() => {
          splitAtPlayhead(store);
        }}
      />
      <IconButton
        disabled={!hasSelection}
        icon="trash"
        label="Remove what is selected (Delete)"
        onClick={() => {
          removeSelection(store);
        }}
      />
      <IconButton
        disabled={!done}
        icon="undo"
        label={done ? `Undo: ${done}` : 'Undo'}
        onClick={undo}
      />
      <IconButton
        disabled={!undone}
        icon="redo"
        label={undone ? `Redo: ${undone}` : 'Redo'}
        onClick={redo}
      />
      <span
        aria-label="Last change"
        className="min-w-0 flex-1 truncate text-dim"
        role="status">
        {done ?? 'No changes yet in this visit'}
      </span>
      <label className="flex items-center gap-2 text-dim">
        <span className="sr-only">Add a layer</span>
        <select
          className="
            h-[30px] rounded-[7px] bg-control px-2 font-semibold text-ink
          "
          value=""
          onChange={({ target }) => {
            edit([
              { type: 'addTrack', track: NEW_TRACKS[Number(target.value)]! },
            ]);
          }}>
          <option disabled hidden value="">
            Add a layer
          </option>
          {NEW_TRACKS.map(({ name }, index) => (
            <option key={name} value={index}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <div className="w-44">
        <Slider
          label="Zoom"
          max={Math.log(SCALE_LIMITS.max)}
          min={Math.log(SCALE_LIMITS.min)}
          step={SCALE_STEP}
          value={Math.log(scale)}
          onSlide={(value) => {
            setScale(Math.exp(value));
          }}
        />
      </div>
      <Button
        disabled={layout.frames === 0}
        variant="quiet"
        onClick={() => {
          const room = window.innerWidth - HEADER_WIDTH - FIT_MARGIN;

          setScale(room / toSeconds(layout.frames, film.rate));
        }}>
        Show all
      </Button>
    </div>
  );
};
