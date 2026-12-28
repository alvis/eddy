import { Icon } from '#components/primitives/Icon';
import { isSoundTrack } from '#film';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { Track } from '#film';

/** switch of a layer */
export type TrackSwitch = 'isHidden' | 'isLocked' | 'isMuted' | 'isSolo';

/** name and switches of a layer */
export type TrackHeaderProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children' | 'onSelect'
> & {
  track: Track;
  isSelected: boolean;
  onSelect: () => void;
  onSwitch: (name: TrackSwitch) => void;
};

const SWITCH_STYLE =
  'flex size-[18px] flex-none items-center justify-center rounded-[4px] text-[10px] font-bold text-faint hover:bg-control hover:text-ink aria-pressed:bg-control aria-pressed:text-ink';

/**
 * shows the name of a layer with its switches
 * @param props props of the component
 * @param props.track layer that is shown
 * @param props.isSelected whether it is selected
 * @param props.onSelect called when it is chosen
 * @param props.onSwitch turns one of its switches
 * @returns rendered element
 */
export const TrackHeader: FC<TrackHeaderProps> = ({
  track,
  isSelected,
  onSelect,
  onSwitch,
  ...divProps
}) => {
  const { name, isHidden = false, isLocked = false } = track;

  const switches = isSoundTrack(track)
    ? [
        { key: 'isMuted' as const, label: `Mute ${name}`, sign: 'M' },
        { key: 'isSolo' as const, label: `Play only ${name}`, sign: 'S' },
      ]
    : [
        {
          key: 'isHidden' as const,
          label: `Hide ${name}`,
          sign: <Icon name={isHidden ? 'hidden' : 'visible'} size={13} />,
        },
      ];

  return (
    <div
      className={`
        flex h-full items-center gap-px border-r border-line pr-1
        ${isSelected ? `bg-raised` : `bg-panel`}
      `}
      {...divProps}>
      <button
        aria-pressed={isSelected}
        className="
          h-full min-w-0 flex-1 truncate pl-3 text-left text-[12px]
          font-semibold
        "
        type="button"
        onClick={onSelect}>
        {name}
      </button>
      {[
        ...switches,
        {
          key: 'isLocked' as const,
          label: `Lock ${name}`,
          sign: <Icon name={isLocked ? 'locked' : 'unlocked'} size={12} />,
        },
      ].map(({ key, label, sign }) => (
        <button
          key={key}
          aria-label={label}
          aria-pressed={track[key] ?? false}
          className={SWITCH_STYLE}
          title={label}
          type="button"
          onClick={() => {
            onSwitch(key);
          }}>
          {sign}
        </button>
      ))}
    </div>
  );
};
