import type { ComponentPropsWithoutRef, FC, ReactNode } from 'react';

/** name of a drawing */
export type IconName = keyof typeof DRAWINGS;

/** drawing with its size */
export type IconProps = Omit<ComponentPropsWithoutRef<'svg'>, 'children'> & {
  name: IconName;
  /** width and height in pixels */
  size?: number;
};

const DEFAULT_SIZE = 16;

const DRAWINGS = {
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  down: <path d="M6 9l6 6 6-6" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" />,
  film: (
    <>
      <rect height="14" rx="1.5" width="18" x="3" y="5" />
      <path d="M8 5v14M16 5v14M3 12h18" />
    </>
  ),
  heading: <path d="M6 5v14M18 5v14M6 12h12" />,
  hidden: (
    <path d="M4 4l16 16M9.5 5.9A9.6 9.6 0 0112 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 01-3 3.6M6 7.8A16 16 0 002.5 12S6 18.5 12 18.5a9 9 0 003.6-.8" />
  ),
  home: <path d="M4 11l8-7 8 7v9h-5.5v-6h-5v6H4z" />,
  join: (
    <path d="M4 6l7 6-7 6zM20 6l-7 6 7 6z" fill="currentColor" stroke="none" />
  ),
  locked: (
    <>
      <rect height="9" rx="2" width="14" x="5" y="11" />
      <path d="M8 11V8a4 4 0 018 0v3" />
    </>
  ),
  next: <path d="M10 5l7 7-7 7" />,
  pause: (
    <path
      d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"
      fill="currentColor"
      stroke="none"
    />
  ),
  play: <path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none" />,
  plus: <path d="M12 5v14M5 12h14" />,
  previous: <path d="M14 5l-7 7 7 7" />,
  record: <circle cx="12" cy="12" fill="currentColor" r="6" stroke="none" />,
  redo: <path d="M15 14l5-5-5-5M20 9H10a6 6 0 000 12h3" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="M16 16l4.5 4.5" />
    </>
  ),
  send: <path d="M12 19V5M6 11l6-6 6 6" />,
  sound: <path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 10v4" />,
  split: <path d="M12 3v18M8 7l-4 5 4 5M16 7l4 5-4 5" />,
  stop: (
    <rect
      fill="currentColor"
      height="10"
      rx="1.5"
      stroke="none"
      width="10"
      x="7"
      y="7"
    />
  ),
  tools: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2.2" />
      <circle cx="9" cy="17" r="2.2" />
    </>
  ),
  trash: <path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" />,
  undo: <path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3" />,
  unlocked: (
    <>
      <rect height="9" rx="2" width="14" x="5" y="11" />
      <path d="M8 11V8a4 4 0 017.5-2" />
    </>
  ),
  up: <path d="M6 15l6-6 6 6" />,
  visible: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
} satisfies Record<string, ReactNode>;

/**
 * draws a small line drawing, decorative as its button has the name
 * @param props props of the component
 * @param props.name drawing to show
 * @param props.size how large it is
 * @returns rendered element
 */
export const Icon: FC<IconProps> = ({
  name,
  size = DEFAULT_SIZE,
  ...svgProps
}) => (
  <svg
    aria-hidden="true"
    className="block flex-none"
    fill="none"
    height={size}
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="1.8"
    viewBox="0 0 24 24"
    width={size}
    {...svgProps}>
    {DRAWINGS[name]}
  </svg>
);
