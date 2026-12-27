import type { ComponentPropsWithoutRef, FC } from 'react';

/** face of Eddy with its size */
export type FaceProps = Omit<ComponentPropsWithoutRef<'svg'>, 'children'> & {
  /** width and height in pixels */
  size?: number;
};

const DEFAULT_SIZE = 20;

/**
 * draws the face of Eddy, decorative as its name stands beside it
 * @param props props of the component
 * @param props.size how large it is
 * @returns rendered element
 */
export const Face: FC<FaceProps> = ({ size = DEFAULT_SIZE, ...svgProps }) => (
  <svg
    aria-hidden="true"
    className="block flex-none"
    height={size}
    viewBox="0 0 24 24"
    width={size}
    {...svgProps}>
    <rect className="fill-eddy" height="18" rx="6" width="20" x="2" y="3" />
    <g className="fill-eddy-ink">
      <rect height="6" rx="1.5" width="3" x="7" y="9" />
      <rect height="6" rx="1.5" width="3" x="14" y="9" />
    </g>
  </svg>
);
