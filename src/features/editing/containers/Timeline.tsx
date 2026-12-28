import { toSeconds } from '#film';

import { useSession, useSessionStore, useFilm } from '#session';

import { Ruler } from '../components/Ruler';
import { SOURCE_DRAG_TYPE } from '../components/SourceCard';
import { useDrag } from '../hooks/useDrag';
import { useVisibleSpan } from '../hooks/useVisibleSpan';
import { findTrackAt, HEADER_WIDTH } from '../timeline/lanes';

import { Playhead } from './Playhead';
import { SuggestionFlags } from './SuggestionFlags';
import { TrackRow } from './TrackRow';

import type {
  ComponentPropsWithoutRef,
  DragEvent,
  FC,
  PointerEvent,
} from 'react';

/** layers of the film along its time */
export type TimelineProps = Omit<ComponentPropsWithoutRef<'div'>, 'children'>;

const RULER_HEIGHT = 26;

/** room after the end of the film in pixels, to drop things there */
const ROOM_AFTER_END = 320;

/**
 * shows all layers of the film and lets the person edit them
 * @param props props of the component
 * @returns rendered element
 */
export const Timeline: FC<TimelineProps> = (props) => {
  const { film, layout } = useFilm();
  const store = useSessionStore();
  const scale = useSession((state) => state.scale);
  const { scrollerRef, visible } = useVisibleSpan();
  const drag = useDrag();
  const { seek, addToFilm } = store.getState();
  const pixelsPerFrame = scale * toSeconds(1, film.rate);
  const width = layout.frames * pixelsPerFrame + ROOM_AFTER_END;

  const getFrame = (clientX: number): number => {
    const scroller = scrollerRef.current!;
    const x = clientX - scroller.getBoundingClientRect().left - HEADER_WIDTH;

    return Math.max(0, (x + scroller.scrollLeft) / pixelsPerFrame);
  };

  const scrub = (event: PointerEvent): void => {
    seek(getFrame(event.clientX));
    drag(event, {
      onMove: (_, { clientX }) => {
        seek(getFrame(clientX));
      },
    });
  };

  const drop = (event: DragEvent): void => {
    const source = event.dataTransfer.getData(SOURCE_DRAG_TYPE);
    const track = film.tracks.find(
      ({ id }) => id === findTrackAt(event.clientY),
    );

    if (!(source && track && !['voice', 'zoom'].includes(track.kind))) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    addToFilm(source, {
      track: track.id,
      frame: Math.round(getFrame(event.clientX)),
    });
  };

  return (
    <div
      ref={scrollerRef}
      aria-label="Timeline"
      className="relative min-h-0 flex-1 overflow-auto overscroll-contain"
      role="region"
      onDragOver={(event) => {
        if (hasSource(event)) {
          event.preventDefault();
        }
      }}
      onDrop={drop}
      {...props}>
      <div
        className="relative grid min-w-full"
        style={{
          width: HEADER_WIDTH + width,
          gridTemplateColumns: `${HEADER_WIDTH}px 1fr`,
        }}>
        <div
          className="
            sticky top-0 left-0 z-50 border-r border-b border-line bg-panel
          "
          style={{ height: RULER_HEIGHT }}
        />
        <div
          className="
            sticky top-0 z-25 cursor-ew-resize overflow-hidden border-b
            border-line bg-panel
          "
          onPointerDown={scrub}>
          <Ruler
            pixelsPerFrame={pixelsPerFrame}
            rate={film.rate}
            visible={visible}
          />
          <SuggestionFlags pixelsPerFrame={pixelsPerFrame} />
        </div>
        {film.tracks.map((track) => (
          <TrackRow
            key={track.id}
            pixelsPerFrame={pixelsPerFrame}
            track={track}
            visible={visible}
            onPointerDown={scrub}
          />
        ))}
        <div
          className="pointer-events-none absolute inset-y-0 right-0"
          style={{ left: HEADER_WIDTH }}>
          <Playhead pixelsPerFrame={pixelsPerFrame} scrollerRef={scrollerRef} />
        </div>
      </div>
    </div>
  );
};

/**
 * tells whether a file of the library is dragged over the timeline
 * @param event news about the drag
 * @returns whether it can be dropped here
 */
function hasSource(event: DragEvent): boolean {
  return event.dataTransfer.types.includes(SOURCE_DRAG_TYPE);
}
