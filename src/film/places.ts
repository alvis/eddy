import type { Film, Place } from './types';

/** rectangle in pixels of the film picture */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
  /** whether the picture is cut to a circle */
  isRound?: boolean;
}

/** where a screen goes, and the face when it moves to make room */
export interface Arrangement {
  screen: Box;
  face?: Box;
}

/** shares of the picture height or width */
const BUBBLE_SIZE = 0.36;
const BUBBLE_MARGIN = 0.05;
const CORNER_SIZE = 0.34;
const CORNER_MARGIN = 0.04;

/**
 * works out the boxes of a screen and of the face beside it
 * @param place where the screen goes
 * @param size picture size of the film
 * @returns boxes in even pixels, which video encoders need
 */
export function arrange(place: Place, size: Film['size']): Arrangement {
  const { width, height } = size;
  const whole = { x: 0, y: 0, width, height };
  const half = toEven(width / 2);
  const left = { x: 0, y: 0, width: half, height };
  const right = { x: width - half, y: 0, width: half, height };

  const diameter = toEven(height * BUBBLE_SIZE);
  const inset = toEven(height * BUBBLE_MARGIN);
  const margin = toEven(height * CORNER_MARGIN);

  const arrangements: Record<Place, Arrangement> = {
    full: { screen: whole },
    bubble: {
      screen: whole,
      face: {
        x: width - inset - diameter,
        y: height - inset - diameter,
        width: diameter,
        height: diameter,
        isRound: true,
      },
    },
    left: { screen: left, face: right },
    right: { screen: right, face: left },
    corner: {
      screen: {
        x: margin,
        y: margin,
        width: toEven(width * CORNER_SIZE),
        height: toEven(height * CORNER_SIZE),
      },
    },
  };

  return arrangements[place];
}

/**
 * rounds to an even number
 * @param value number to round
 * @returns nearest even number
 */
function toEven(value: number): number {
  return Math.round(value / 2) * 2;
}
