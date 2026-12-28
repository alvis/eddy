import { TrackHeader } from '../components/TrackHeader';
import { useEditing, useEditingStore } from '../hooks/useEditing';
import { LANE_HEIGHTS } from '../timeline/lanes';

import { FaceLane } from './FaceLane';
import { PieceLane } from './PieceLane';
import { VoiceLane } from './VoiceLane';
import { ZoomLane } from './ZoomLane';

import type { FC } from 'react';

import type { Track } from '#film';

import type { LaneProps } from './FaceLane';

const LANES: Partial<Record<Track['kind'], FC<LaneProps>>> = {
  face: FaceLane,
  voice: VoiceLane,
  zoom: ZoomLane,
};

/**
 * shows one layer with its name
 * @param props layer with its place on the timeline
 * @param props.track layer that is shown
 * @param props.pixelsPerFrame width of one frame
 * @param props.visible part in pixels that is on the screen
 * @returns two cells of the timeline
 */
export const TrackRow: FC<LaneProps> = ({
  track,
  pixelsPerFrame,
  visible,
  ...divProps
}) => {
  const { id, kind } = track;
  const isSelected = useEditing(
    ({ selection }) => selection?.kind === 'track' && selection.id === id,
  );
  const { edit, select } = useEditingStore().getState();
  const Lane = LANES[kind] ?? PieceLane;

  return (
    <>
      <div
        className="sticky left-0 z-40 border-b border-line"
        style={{ height: LANE_HEIGHTS[kind] }}>
        <TrackHeader
          isSelected={isSelected}
          track={track}
          onSelect={() => {
            select({ kind: 'track', id });
          }}
          onSwitch={(name) => {
            const change = { [name]: !(track[name] ?? false) };

            edit([{ type: 'changeTrack', track: id, change }]);
          }}
        />
      </div>
      <div
        className="relative border-b border-line bg-ground"
        data-track={id}
        {...divProps}>
        <Lane pixelsPerFrame={pixelsPerFrame} track={track} visible={visible} />
      </div>
    </>
  );
};
