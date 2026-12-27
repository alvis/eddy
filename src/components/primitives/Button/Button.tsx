import { Icon } from '#components/primitives/Icon';

import type { ComponentPropsWithoutRef, FC, PropsWithChildren } from 'react';

import type { IconName } from '#components/primitives/Icon';

/** button with a name that can be read */
export type ButtonProps = PropsWithChildren<
  ComponentPropsWithoutRef<'button'>
> & {
  /** `primary` for the one thing to do next, `quiet` for what is rarely needed, `eddy` for what the assistant offers */
  variant?: 'eddy' | 'plain' | 'primary' | 'quiet';
  size?: 'large' | 'medium' | 'small';
  icon?: IconName;
};

const COLORS = {
  plain: 'bg-control text-ink',
  primary: 'bg-ink text-ground',
  quiet: 'bg-transparent text-dim',
  eddy: 'bg-eddy-soft text-eddy-text',
};

const SIZES = {
  small: 'h-6 px-2 text-[12px]',
  medium: 'h-[30px] px-3 text-[13px]',
  large: 'h-10 px-5 text-[14px]',
};

/** size of the drawing in pixels */
const ICON_SIZE = { small: 12, medium: 15, large: 16 };

/**
 * shows a button with a label
 * @param props props of the component
 * @param props.variant how much it stands out
 * @param props.size how large it is
 * @param props.icon drawing on the button
 * @param props.children what is written or drawn inside
 * @param props.className further classes
 * @returns rendered element
 */
export const Button: FC<ButtonProps> = ({
  variant = 'plain',
  size = 'medium',
  icon,
  children,
  className = '',
  ...buttonProps
}) => (
  <button
    className={`
      inline-flex flex-none items-center justify-center gap-[7px] rounded-[7px]
      font-semibold whitespace-nowrap
      hover:brightness-125
      disabled:opacity-40
      ${COLORS[variant]}
      ${SIZES[size]}
      ${className}
    `}
    type="button"
    {...buttonProps}>
    {icon && <Icon name={icon} size={ICON_SIZE[size]} />}
    {children}
  </button>
);
