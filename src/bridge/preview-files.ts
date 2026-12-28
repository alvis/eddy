/** files made for a source so it can be played and drawn at once */
export const PREVIEW_FILES = {
  /** smaller copy with even frames, quick to jump in */
  video: 'preview.mp4',
  /** smaller copy of a still picture */
  still: 'still.jpg',
  /** small pictures, one for each second */
  strip: 'strip.jpg',
  /** loudness of each hundredth of a second */
  levels: 'levels.bin',
} as const;

/** pictures in one row of the strip */
export const STRIP_COLUMNS = 30;

/** highest value of a level in the levels file */
export const LEVEL_MAX = 255;

/** decibels between the lowest and the highest level */
export const LEVEL_DECIBELS = 72;
