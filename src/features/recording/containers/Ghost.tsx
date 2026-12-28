import { useEffect, useRef } from 'react';

import { getPreviewUrl, PREVIEW_FILES } from '#bridge';
import { toSeconds } from '#film';
import { useFilm, useSession } from '#session';

import { findLine } from '../prompter/script';
import { findNeighbor } from '../review/neighbors';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** last position of the person, to sit down the same way again */
export type GhostProps = Omit<ComponentPropsWithoutRef<'video'>, 'children'>;

/** frame before the cut, as the last one may already be the next picture */
const BEFORE_CUT = 2;

/**
 * lays the clip beside the new take over the camera
 * @param props props of the component
 * @returns rendered element, nothing without a clip beside it
 */
export const Ghost: FC<GhostProps> = (props) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const { film, layout } = useFilm();
  const chosen = useSession(({ line }) => line);
  const last =
    findNeighbor(film, findLine(film, chosen)?.id) ??
    // a film with only this line shows how it was said before
    layout.clips[0];
  const time = toSeconds((last?.clip.out ?? 0) - BEFORE_CUT, film.rate);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.currentTime = time;
    }
  }, [time]);

  return (
    last?.source.kind === 'video' && (
      <video
        ref={videoRef}
        muted
        aria-label="Your last position"
        className="
          absolute inset-0 size-full -scale-x-100 object-cover opacity-40
        "
        src={getPreviewUrl(last.source.key, PREVIEW_FILES.video)}
        {...props}
      />
    )
  );
};
