import { Slider } from '#components/primitives/Slider';

import { useDraftEdit } from '../hooks/useDraftEdit';
import { useFilm } from '../hooks/useEditing';

import type { FC } from 'react';

import type { BenchPartProps } from './Bench';

const PERCENT = 100;

/** what can be set, in percent of the picture */
const SETTINGS = [
  { key: 'scale', label: 'Size', min: 105, max: 300 },
  { key: 'x', label: 'Left to right', min: 0, max: 100 },
  { key: 'y', label: 'Top to bottom', min: 0, max: 100 },
] as const;

/**
 * shows how close a zoom goes, and where to
 * @param props props of the component
 * @param props.id thing that is selected
 * @returns rendered element
 */
export const ZoomBench: FC<BenchPartProps> = ({ id, ...divProps }) => {
  const { film } = useFilm();
  const { tryEdit, keep } = useDraftEdit();
  const zoom = film.zooms.find((candidate) => candidate.id === id)!;

  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3" {...divProps}>
      {SETTINGS.map(({ key, label, min, max }) => {
        const value = Math.round(zoom[key] * PERCENT);

        return (
          <div key={key} className="w-64">
            <Slider
              label={label}
              max={max}
              min={min}
              text={`${value}%`}
              value={value}
              onRelease={keep}
              onSlide={(percent) => {
                tryEdit({
                  type: 'changeZoom',
                  zoom: id,
                  change: { [key]: percent / PERCENT },
                });
              }}
            />
          </div>
        );
      })}
    </div>
  );
};
