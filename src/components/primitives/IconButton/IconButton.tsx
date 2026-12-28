import { Icon } from '#components/primitives/Icon';

import type { ComponentPropsWithoutRef, FC } from 'react';

import type { IconName } from '#components/primitives/Icon';

/** button that shows only a drawing */
export type IconButtonProps = Omit<
  ComponentPropsWithoutRef<'button'>,
  'aria-label' | 'children' | 'title'
> & {
  icon: IconName;
  /** says what it does, for screen readers and as a hint */
  label: string;
  /** size of the drawing in pixels */
  size?: number;
};

/**
 * shows a button without a visible label
 * @param props props of the component
 * @param props.icon drawing on the button
 * @param props.label what it is called
 * @param props.size how large it is
 * @param props.className further classes
 * @returns rendered element
 */
export const IconButton: FC<IconButtonProps> = ({
  icon,
  label,
  size,
  className = '',
  ...buttonProps
}) => (
  <button
    aria-label={label}
    className={`
      inline-flex size-[30px] flex-none items-center justify-center
      rounded-[7px] text-dim
      hover:bg-control hover:text-ink
      disabled:opacity-40
      disabled:hover:bg-transparent
      ${className}
    `}
    title={label}
    type="button"
    {...buttonProps}>
    <Icon name={icon} size={size} />
  </button>
);
