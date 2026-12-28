import { Button } from '#components/primitives/Button';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** recording that waits for a decision */
export type TakeReviewProps = Omit<
  ComponentPropsWithoutRef<'section'>,
  'children'
> & {
  /** what to know about it */
  remarks: string[];
  /** whether keeping it starts the next line at once */
  isGoingOn: boolean;
  onKeep: () => void;
  onRepeat: () => void;
  onReplay: () => void;
};

/**
 * asks what happens with a recording
 * @param props props of the component
 * @param props.remarks what to know about it
 * @param props.isGoingOn whether the next line starts after it
 * @param props.onKeep puts it in the film
 * @param props.onRepeat records the line once more
 * @param props.onReplay plays it between its neighbors
 * @returns rendered element
 */
export const TakeReview: FC<TakeReviewProps> = ({
  remarks,
  isGoingOn,
  onKeep,
  onRepeat,
  onReplay,
  ...sectionProps
}) => (
  <section
    aria-label="Your take"
    className="
      flex w-[680px] max-w-full flex-col gap-3 rounded-[10px] border border-edge
      bg-panel p-4 shadow-xl
    "
    {...sectionProps}>
    <p role="status">{remarks.join(' ')}</p>
    <div className="flex items-center gap-2">
      <Button icon="check" variant="primary" onClick={onKeep}>
        {isGoingOn ? 'Keep it, next line' : 'Keep it'}
      </Button>
      <Button icon="record" onClick={onRepeat}>
        Once more
      </Button>
      <Button icon="play" onClick={onReplay}>
        Hear it in the film
      </Button>
      <span className="ml-auto text-dim">Return keeps, Space repeats</span>
    </div>
  </section>
);
