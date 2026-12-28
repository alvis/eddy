import { getPreviewUrl, PREVIEW_FILES, STRIP_COLUMNS } from '#bridge';
import { Button } from '#components/primitives/Button';
import { Icon } from '#components/primitives/Icon';
import { formatTime } from '#film';

import type { ComponentPropsWithoutRef, FC, ReactNode } from 'react';

import type { FrameRate, Source } from '#film';

/** file in the library */
export type SourceCardProps = Omit<
  ComponentPropsWithoutRef<'li'>,
  'children'
> & {
  /** what else can be done with it */
  children?: ReactNode;
  source: Source;
  rate: FrameRate;
  /** share of its preview that is made */
  share: number;
  /** whether the film shows or plays it */
  isUsed: boolean;
  /** layers it can go to */
  places: Array<{ track: string; label: string }>;
  onAdd: (track: string) => void;
};

const PERCENT = 100;

/** type under which a dragged source travels to the timeline */
export const SOURCE_DRAG_TYPE = 'application/x-eddy-source';

/**
 * shows a file with the layers it can be added to
 * @param props props of the component
 * @param props.source file that is shown
 * @param props.rate frame rate of the film
 * @param props.share share of its preview that is made
 * @param props.isUsed whether the film contains it
 * @param props.places layers it can go to
 * @param props.onAdd adds it to a layer
 * @param props.children what else can be done with it
 * @returns rendered element
 */
export const SourceCard: FC<SourceCardProps> = ({
  source,
  rate,
  share,
  isUsed,
  places,
  onAdd,
  children,
  ...liProps
}) => {
  const { key, name, kind, frames } = source;
  const isReady = share === 1;
  const picture = kind === 'image' ? PREVIEW_FILES.still : PREVIEW_FILES.strip;

  return (
    <li
      className="
        flex gap-3 rounded-[8px] p-2
        hover:bg-raised
      "
      draggable={isReady}
      onDragStart={(event) => {
        event.dataTransfer.setData(SOURCE_DRAG_TYPE, source.id);
      }}
      {...liProps}>
      <span
        className="
          relative flex h-[54px] w-24 flex-none items-center justify-center
          overflow-hidden rounded-[5px] bg-control text-faint
        ">
        <Icon name={kind === 'audio' ? 'sound' : 'film'} />
        {isReady && kind !== 'audio' && (
          <span
            className="absolute inset-0 bg-no-repeat"
            style={{
              backgroundImage: `url(${getPreviewUrl(key, picture)})`,
              backgroundSize:
                kind === 'image' ? 'cover' : `${STRIP_COLUMNS * PERCENT}% auto`,
            }}
          />
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="truncate font-semibold" title={name}>
          {name}
        </span>
        <span className="text-[12px] text-dim">
          {isReady
            ? [
                frames
                  ? formatTime(frames, rate).replace(/\.\d+$/, '')
                  : 'Picture',
                ...(isUsed ? ['in the film'] : []),
              ].join(', ')
            : `Getting ready, ${Math.round(share * PERCENT)}%`}
        </span>
        <div className="flex flex-wrap gap-1.5">
          {places.map(({ track, label }) => (
            <Button
              key={track}
              disabled={!isReady}
              icon="plus"
              size="small"
              onClick={() => {
                onAdd(track);
              }}>
              {label}
            </Button>
          ))}
        </div>
        {children}
      </div>
    </li>
  );
};
