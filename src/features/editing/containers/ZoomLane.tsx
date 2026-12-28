import { Block } from '../components/Block';
import { useDrag } from '../hooks/useDrag';
import { useEditing, useEditingStore, useFilm } from '../hooks/useEditing';
import { getLayout } from '../stores/layouts';
import { dragZoom, dragZoomEdge } from '../timeline/gestures';
import { LANE_COLORS } from '../timeline/lanes';

import type { FC, PointerEvent } from 'react';

import type { Side } from '../timeline/gestures';

import type { LaneProps } from './FaceLane';

const PERCENT = 100;

/**
 * shows the moments where the picture moves closer
 * @param props props of the component
 * @param props.track layer that is shown
 * @param props.pixelsPerFrame width of one frame
 * @param props.visible part in pixels that is on the screen
 * @returns rendered element
 */
export const ZoomLane: FC<LaneProps> = ({
  track,
  pixelsPerFrame,
  visible,
  ...divProps
}) => {
  const { layout } = useFilm();
  const store = useEditingStore();
  const selection = useEditing((state) => state.selection);
  const drag = useDrag();
  const { select, tryEdits, finishDraft } = store.getState();

  const move = (event: PointerEvent, id: string, side?: Side): void => {
    const { film: before } = store.getState().history;
    const { start } = getLayout(before).zooms.find(
      ({ zoom }) => zoom.id === id,
    )!;

    drag(event, {
      onMove: ({ x }) => {
        const delta = Math.round(x / pixelsPerFrame);

        select({ kind: 'zoom', id });
        tryEdits(
          side
            ? dragZoomEdge(before, id, { side, delta })
            : dragZoom(before, id, start + delta),
        );
      },
      onEnd: finishDraft,
    });
  };

  return (
    <div className={track.isHidden ? 'opacity-35' : ''} {...divProps}>
      {layout.zooms
        .filter(({ start, end }) => {
          const { start: from, end: to } = visible;

          return end * pixelsPerFrame > from && start * pixelsPerFrame < to;
        })
        .map(({ zoom: { id, scale }, start, end }) => {
          const size = `${Math.round(scale * PERCENT)}%`;

          return (
            <Block
              key={id}
              color={LANE_COLORS.zoom}
              isLocked={track.isLocked}
              isSelected={selection?.kind === 'zoom' && selection.id === id}
              label={`Zoom to ${size}`}
              left={start * pixelsPerFrame}
              width={(end - start) * pixelsPerFrame}
              onGrab={(event) => {
                move(event, id);
              }}
              onGrabEdge={(event, side) => {
                move(event, id, side);
              }}
              onSelect={() => {
                select({ kind: 'zoom', id });
              }}>
              <span
                className="
                  block truncate px-2.5 text-[11px] font-semibold text-ground
                ">
                {size}
              </span>
            </Block>
          );
        })}
    </div>
  );
};
