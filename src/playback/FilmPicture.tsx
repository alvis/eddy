import { useFilm } from '#session';

import { useFilmPlayer } from './use-film-player';

import type { ComponentPropsWithoutRef, FC, PropsWithChildren } from 'react';

/** picture of the open film, with what is written over it */
export type FilmPictureProps = PropsWithChildren<
  ComponentPropsWithoutRef<'div'>
>;

const PERCENT = 100;

/**
 * shows and plays the open film as large as its parent allows
 * @param props props of the component
 * @param props.children what is written over the picture
 * @returns rendered element
 */
export const FilmPicture: FC<FilmPictureProps> = ({
  children,
  ...divProps
}) => {
  const hostRef = useFilmPlayer();
  const { film } = useFilm();
  const { width, height } = film.size;

  return (
    <div
      className="@container-size flex size-full items-center justify-center"
      {...divProps}>
      <div
        aria-label="Picture"
        className="@container relative overflow-hidden rounded-[4px] bg-black"
        style={{
          aspectRatio: `${width} / ${height}`,
          width: `min(100cqw, ${(width / height) * PERCENT}cqh)`,
        }}
        role="group">
        <div ref={hostRef} className="absolute inset-0" />
        {children}
      </div>
    </div>
  );
};
