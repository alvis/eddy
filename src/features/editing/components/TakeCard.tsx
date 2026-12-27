import { formatTime } from '#film';

import { Thumbnails } from './Thumbnails';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { FrameRate, Source, Take } from '#film';

/** one recording of a line */
export type TakeCardProps = Omit<
  ComponentPropsWithoutRef<'button'>,
  'children'
> & {
  take: Take;
  source: Source;
  rate: FrameRate;
  /** position among the takes of the line, from 1 */
  number: number;
  isInFilm: boolean;
  /** whether the line got other words since */
  isOutdated: boolean;
};

/** size of a wide picture in pixels, taller ones leave room beside them */
const PICTURE = { width: 128, height: 72 };

/**
 * shows a take with its first picture
 * @param props props of the component
 * @param props.take take to show
 * @param props.source recording that it is a part of
 * @param props.rate frame rate of the film
 * @param props.number position among the takes of the line
 * @param props.isInFilm whether the film shows this take
 * @param props.isOutdated whether the line got other words since
 * @returns rendered element
 */
export const TakeCard: FC<TakeCardProps> = ({
  take,
  source,
  rate,
  number,
  isInFilm,
  isOutdated,
  ...buttonProps
}) => (
  <button
    aria-pressed={isInFilm}
    className={`
      flex flex-none flex-col gap-1 rounded-[8px] p-1.5 text-left
      ${isInFilm ? 'bg-control' : 'hover:bg-raised'}
    `}
    type="button"
    {...buttonProps}>
    <span
      className="
        relative flex items-center justify-center overflow-hidden rounded-[6px]
        bg-ground text-dim
      "
      style={PICTURE}>
      {source.kind === 'audio' ? (
        'Voice only'
      ) : (
        <span
          className="relative h-full"
          style={{ aspectRatio: getShape(source) }}>
          <Thumbnails
            first={take.in}
            pixelsPerFrame={1}
            rate={rate}
            source={source}
            visible={{ start: 0, end: 1 }}
            {...PICTURE}
          />
        </span>
      )}
      {isInFilm && (
        <span
          className="
            absolute top-1 left-1 rounded-full bg-ink px-2 text-[11px]
            font-semibold text-ground
          ">
          In the film
        </span>
      )}
    </span>
    <span className="flex justify-between gap-2">
      <span className="font-semibold">Take {number}</span>
      <span className="text-dim">{formatTime(take.out - take.in, rate)}</span>
    </span>
    {isOutdated && <span className="text-[12px] text-dim">Older words</span>}
  </button>
);

/**
 * finds the shape of a picture
 * @param source recording
 * @param source.size size of its picture
 * @returns ratio of its width to its height
 */
function getShape({ size = PICTURE }: Source): number {
  return size.width / size.height;
}
