import { Button } from '#components/primitives/Button';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** what became of a line */
export type LineStatusProps = Omit<
  ComponentPropsWithoutRef<'div'>,
  'children'
> & {
  /** seconds it takes to say the line */
  seconds: number;
  /** place in the film, absent when the film does not have the line */
  time?: string;
  /** recordings of the line */
  takes: number;
  /** shows its place in the film */
  onShow: () => void;
  /** opens the prompter with this line */
  onRecord: () => void;
};

/**
 * shows whether a line is recorded and where it is in the film
 * @param props props of the component
 * @param props.seconds seconds it takes to say the line
 * @param props.time place in the film
 * @param props.takes recordings of the line
 * @param props.onShow shows its place in the film
 * @param props.onRecord opens the prompter with this line
 * @returns rendered element
 */
export const LineStatus: FC<LineStatusProps> = ({
  seconds,
  time,
  takes,
  onShow,
  onRecord,
  ...divProps
}) => (
  <div
    className="
      flex w-36 flex-none flex-col items-end gap-1.5 pt-[3px] text-[12px]
      text-dim
    "
    {...divProps}>
    {time === undefined ? (
      <>
        {takes === 0 ? (
          <span className="font-semibold text-alert">Not recorded</span>
        ) : (
          <span>{takes === 1 ? '1 take' : `${takes} takes`}, none used</span>
        )}
        <Button icon="record" size="small" onClick={onRecord}>
          Record
        </Button>
      </>
    ) : (
      <button
        aria-label={`Show it in the film at ${time}`}
        className="
          underline decoration-edge underline-offset-3
          hover:text-ink
        "
        type="button"
        onClick={onShow}>
        In the film at {time}
      </button>
    )}
    <span>about {Math.max(1, Math.round(seconds))} s</span>
  </div>
);
