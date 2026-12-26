import type {
  ComponentPropsWithoutRef,
  FC,
  PointerEvent,
  PropsWithChildren,
} from 'react';

import type { Side } from '../timeline/gestures';

/** thing on a layer that can be selected, moved and trimmed */
export type BlockProps = PropsWithChildren<
  Omit<
    ComponentPropsWithoutRef<'div'>,
    'className' | 'color' | 'onSelect' | 'style'
  >
> & {
  /** says what it is, for screen readers and as a hint */
  label: string;
  /** place in pixels */
  left: number;
  width: number;
  /** color of its layer */
  color: string;
  isSelected: boolean;
  /** whether its layer is locked, so it can only be selected */
  isLocked?: boolean;
  onSelect: () => void;
  onGrab: (event: PointerEvent) => void;
  onGrabEdge: (event: PointerEvent, side: Side) => void;
};

/** gap to the next block in pixels */
const GAP = 1;

const SIDES: Side[] = ['start', 'end'];

/**
 * shows one block of the timeline
 * @param props props of the component
 * @param props.label what it is called
 * @param props.left distance from the start of the timeline in pixels
 * @param props.width width in pixels
 * @param props.color color of its layer
 * @param props.isSelected whether it is selected
 * @param props.isLocked whether it can only be selected
 * @param props.onSelect called when it is chosen
 * @param props.onGrab called when the block is grabbed
 * @param props.onGrabEdge called when one of its edges is grabbed
 * @param props.children what is written or drawn inside
 * @returns rendered element
 */
export const Block: FC<BlockProps> = ({
  label,
  left,
  width,
  color,
  isSelected,
  isLocked = false,
  onSelect,
  onGrab,
  onGrabEdge,
  children,
  ...divProps
}) => (
  <div
    className={`
      absolute inset-y-px overflow-hidden rounded-[4px]
      ${isSelected ? `z-10 outline-2 outline-white` : ''}
    `}
    style={{ left, width: Math.max(2, width - GAP), background: color }}
    {...divProps}>
    <button
      aria-label={label}
      aria-pressed={isSelected}
      className="absolute inset-0 text-left"
      title={label}
      type="button"
      onClick={onSelect}
      onPointerDown={isLocked ? undefined : onGrab}>
      {children}
    </button>
    {!isLocked &&
      SIDES.map((side) => (
        <span
          key={side}
          className={`
            absolute inset-y-0 w-[7px] cursor-ew-resize
            hover:bg-white/80
            ${side === 'start' ? `left-0` : `right-0`}
            ${isSelected ? `bg-white` : ''}
          `}
          data-side={side}
          onPointerDown={(event) => {
            onGrabEdge(event, side);
          }}
        />
      ))}
  </div>
);
