import type { ComponentPropsWithoutRef, FC } from 'react';

/** round button that starts and stops */
export type RecordButtonProps = Omit<
  ComponentPropsWithoutRef<'button'>,
  'aria-label' | 'children'
> & {
  label: string;
  isRunning: boolean;
  /** whether a file is written, which is what red means */
  isRecording: boolean;
};

/**
 * shows a round button, a circle to start and a square to stop
 * @param props props of the component
 * @param props.label what a click does
 * @param props.isRunning whether a click stops something
 * @param props.isRecording whether a click is about a recording
 * @returns rendered element
 */
export const RecordButton: FC<RecordButtonProps> = ({
  label,
  isRunning,
  isRecording,
  ...buttonProps
}) => (
  <button
    aria-label={label}
    className="
      flex size-14 flex-none items-center justify-center rounded-full border-3
      border-ink
      hover:brightness-110
      disabled:opacity-40
    "
    title={label}
    type="button"
    {...buttonProps}>
    <span
      className={`
        transition-all
        ${isRunning ? 'size-5 rounded-[4px]' : 'size-10 rounded-full'}
        ${isRecording ? 'bg-record' : 'bg-ink'}
      `}
    />
  </button>
);
