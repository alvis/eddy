import { Icon } from '#components/primitives/Icon';

import { Block } from '../components/Block';
import { Thumbnails } from '../components/Thumbnails';
import { useDrag } from '../hooks/useDrag';
import { useEditing, useEditingStore, useFilm } from '../hooks/useEditing';
import { dragClip, dragClipEdge } from '../timeline/gestures';
import { LANE_COLORS, LANE_HEIGHTS } from '../timeline/lanes';

import type { ComponentPropsWithoutRef, FC, PointerEvent } from 'react';

import type { Span, Track } from '#film';

import type { Side } from '../timeline/gestures';

/** lane with its place on the timeline */
export type LaneProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'> & {
  track: Track;
  /** pixels for one frame */
  pixelsPerFrame: number;
  /** part in pixels that is on the screen */
  visible: Span;
};

/** width of the mark at a cut in pixels */
const JOIN_WIDTH = 18;

/**
 * shows the clips of the main lane and the cuts between them
 * @param props props of the component
 * @param props.track layer that is shown
 * @param props.pixelsPerFrame width of one frame
 * @param props.visible part in pixels that is on the screen
 * @returns rendered element
 */
export const FaceLane: FC<LaneProps> = ({
  track,
  pixelsPerFrame,
  visible,
  ...divProps
}) => {
  const { film, layout } = useFilm();
  const store = useEditingStore();
  const selection = useEditing((state) => state.selection);
  const previews = useEditing((state) => state.previews);
  const drag = useDrag();
  const { select, tryEdits, finishDraft } = store.getState();

  const move = (event: PointerEvent, id: string, side?: Side): void => {
    const { film: before } = store.getState().history;

    drag(event, {
      onMove: ({ x }) => {
        const delta = Math.round(x / pixelsPerFrame);

        select({ kind: 'clip', id });
        tryEdits(
          side
            ? dragClipEdge(before, id, { side, delta })
            : dragClip(before, id, delta),
        );
      },
      onEnd: finishDraft,
    });
  };

  return (
    <div {...divProps}>
      {layout.clips.map(({ clip, source, start, end, join }, index) => {
        const { id } = clip;
        const left = start * pixelsPerFrame;
        const width = (end - start) * pixelsPerFrame;
        const isJoinSelected =
          selection?.kind === 'join' && selection.id === id;

        return [
          <Block
            key={id}
            color={LANE_COLORS.face}
            isLocked={track.isLocked}
            isSelected={selection?.kind === 'clip' && selection.id === id}
            label={`Clip ${index + 1}, ${source.name}`}
            left={left}
            width={width}
            onGrab={(event) => {
              move(event, id);
            }}
            onGrabEdge={(event, side) => {
              move(event, id, side);
            }}
            onSelect={() => {
              select({ kind: 'clip', id });
            }}>
            {previews[source.key] === 1 && source.kind !== 'audio' && (
              <Thumbnails
                first={clip.in}
                height={LANE_HEIGHTS.face}
                pixelsPerFrame={pixelsPerFrame}
                rate={film.rate}
                source={source}
                visible={{
                  start: visible.start - left,
                  end: visible.end - left,
                }}
                width={width}
              />
            )}
          </Block>,
          index > 0 && (
            <button
              key={`join-${id}`}
              aria-label={
                join
                  ? `Transition before clip ${index + 1}`
                  : `Cut before clip ${index + 1}`
              }
              aria-pressed={isJoinSelected}
              className={`
                absolute top-1/2 z-20 flex -translate-1/2 items-center
                justify-center rounded-[4px]
                ${
                  join
                    ? 'size-[18px] bg-ink text-ground'
                    : `
                      size-[10px] bg-faint text-transparent
                      hover:bg-ink
                    `
                }
                ${isJoinSelected ? `outline-2 outline-white` : ''}
              `}
              style={{ left, maxWidth: JOIN_WIDTH }}
              title="Set a transition"
              type="button"
              onClick={() => {
                select({ kind: 'join', id });
              }}>
              <Icon name="join" size={12} />
            </button>
          ),
        ];
      })}
    </div>
  );
};
