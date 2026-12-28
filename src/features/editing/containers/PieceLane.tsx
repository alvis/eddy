import { isSoundTrack } from '#film';

import { Block } from '../components/Block';
import { Waveform } from '../components/Waveform';
import { useDrag } from '../hooks/useDrag';
import { useEditing, useEditingStore, useFilm } from '../hooks/useEditing';
import { getLayout } from '../stores/layouts';
import { dragPiece, dragPieceEdge, snap } from '../timeline/gestures';
import { findTrackAt, LANE_COLORS, LANE_HEIGHTS } from '../timeline/lanes';

import type { FC, PointerEvent } from 'react';

import type { Film } from '#film';

import type { Side } from '../timeline/gestures';

import type { LaneProps } from './FaceLane';

/** distance in pixels at which a piece sticks to a cut or the playhead */
const SNAP_DISTANCE = 7;

/**
 * shows the screens or sounds of one layer
 * @param props props of the component
 * @param props.track layer that is shown
 * @param props.pixelsPerFrame width of one frame
 * @param props.visible part in pixels that is on the screen
 * @returns rendered element
 */
export const PieceLane: FC<LaneProps> = ({
  track,
  pixelsPerFrame,
  visible,
  ...divProps
}) => {
  const { film, layout } = useFilm();
  const store = useEditingStore();
  const selection = useEditing((state) => state.selection);
  const levels = useEditing((state) => state.levels);
  const drag = useDrag();
  const { select, tryEdits, finishDraft } = store.getState();
  const isSound = isSoundTrack(track);

  const move = (event: PointerEvent, id: string, side?: Side): void => {
    const { history, frame } = store.getState();
    const { film: before } = history;
    const { clips, pieces } = getLayout(before);
    const { start } = pieces.find(({ piece }) => piece.id === id)!;
    const targets = [0, frame, ...clips.map(({ end }) => end)];

    drag(event, {
      onMove: ({ x }, { clientY }) => {
        const delta = Math.round(x / pixelsPerFrame);

        select({ kind: 'piece', id });
        tryEdits(
          side
            ? dragPieceEdge(before, id, { side, delta })
            : dragPiece(before, id, {
                start: snap(
                  start + delta,
                  targets,
                  SNAP_DISTANCE / pixelsPerFrame,
                ),
                track: findSimilarTrack(before, track.id, findTrackAt(clientY)),
              }),
        );
      },
      onEnd: finishDraft,
    });
  };

  return (
    <div
      className={track.isMuted || track.isHidden ? 'opacity-35' : ''}
      {...divProps}>
      {layout.pieces
        .filter(({ piece }) => piece.track === track.id)
        .map(({ piece, source, start, end }) => {
          const { id } = piece;
          const left = start * pixelsPerFrame;
          const width = (end - start) * pixelsPerFrame;
          const sound = isSound ? levels[source.key] : undefined;

          return (
            <Block
              key={id}
              color={LANE_COLORS[track.kind]}
              isLocked={track.isLocked}
              isSelected={selection?.kind === 'piece' && selection.id === id}
              label={`${source.name} on ${track.name}`}
              left={left}
              width={width}
              onGrab={(event) => {
                move(event, id);
              }}
              onGrabEdge={(event, side) => {
                move(event, id, side);
              }}
              onSelect={() => {
                select({ kind: 'piece', id });
              }}>
              {sound && (
                <Waveform
                  className="absolute inset-y-0 text-ground/25"
                  first={piece.in}
                  height={LANE_HEIGHTS[track.kind] - 2}
                  levels={sound}
                  pixelsPerFrame={pixelsPerFrame}
                  rate={film.rate}
                  visible={{
                    start: visible.start - left,
                    end: visible.end - left,
                  }}
                  width={width}
                />
              )}
              <span
                className="
                  relative block truncate px-2.5 text-[11px] font-semibold
                  text-ground
                ">
                {source.name}
              </span>
            </Block>
          );
        })}
    </div>
  );
};

/**
 * finds the layer a piece may be dropped on
 * @param film film to look at
 * @param from layer it comes from
 * @param to layer under the pointer
 * @returns the layer under the pointer if it holds the same kind of thing
 */
function findSimilarTrack(film: Film, from: string, to?: string): string {
  const [origin, target] = [from, to].map((id) =>
    film.tracks.find((track) => track.id === id),
  );
  const isSimilar =
    target &&
    !target.isLocked &&
    (target.kind === origin!.kind ||
      (isSoundTrack(target) &&
        isSoundTrack(origin!) &&
        target.kind !== 'voice'));

  return isSimilar ? target.id : from;
}
