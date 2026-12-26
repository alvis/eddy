import { Waveform } from '../components/Waveform';
import { useEditing, useFilm } from '../hooks/useEditing';
import { LANE_HEIGHTS } from '../timeline/lanes';

import type { FC } from 'react';

import type { LaneProps } from './FaceLane';

/**
 * shows the speech of the clips, which moves together with their picture
 * @param props props of the component
 * @param props.track layer that is shown
 * @param props.pixelsPerFrame width of one frame
 * @param props.visible part in pixels that is on the screen
 * @returns rendered element
 */
export const VoiceLane: FC<LaneProps> = ({
  track,
  pixelsPerFrame,
  visible,
  ...divProps
}) => {
  const { film, layout } = useFilm();
  const levels = useEditing((state) => state.levels);

  return (
    <div
      className={`
        text-layer-voice
        ${track.isMuted ? 'opacity-35' : ''}
      `}
      {...divProps}>
      {layout.clips.map(({ clip, source, start, end }) => {
        const left = start * pixelsPerFrame;
        const width = (end - start) * pixelsPerFrame;
        const sound = levels[source.key];

        return (
          <div
            key={clip.id}
            className="
              absolute inset-y-px overflow-hidden rounded-[4px] bg-raised
            "
            style={{ left, width: Math.max(1, width - 1) }}>
            {sound && (
              <Waveform
                first={clip.in}
                height={LANE_HEIGHTS.voice - 2}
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
          </div>
        );
      })}
    </div>
  );
};
