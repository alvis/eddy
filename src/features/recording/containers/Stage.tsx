import { Button } from '#components/primitives/Button';
import { FilmPicture } from '#playback';

import { CameraView } from '../components/CameraView';
import { ScreenPicker } from '../components/ScreenPicker';
import { SoundWave } from '../components/SoundWave';
import { TakeReview } from '../components/TakeReview';
import { useRecording, useRecordingStore } from '../stores/use-recording';

import { Ghost } from './Ghost';
import { PrompterText } from './PrompterText';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** picture of the person with the text over it */
export type StageProps = Omit<ComponentPropsWithoutRef<'section'>, 'children'>;

/** rows of text over the camera, so the eyes stay near the lens */
const ROWS = 3;

/** rows of text without a camera, where more can be seen at once */
const TALK_ROWS = 8;

/**
 * shows the camera, the text, and whatever has to be decided
 * @param props props of the component
 * @returns rendered element
 */
export const Stage: FC<StageProps> = (props) => {
  const phase = useRecording((state) => state.phase);
  const kind = useRecording(({ settings }) => settings.kind);
  const isApart = useRecording(({ popup }) => popup !== undefined);

  return (
    <section
      aria-label="Camera and text"
      className="relative min-h-0 flex-1 overflow-hidden bg-ground"
      {...props}>
      {phase === 'replay' ? (
        <FilmPicture />
      ) : (
        <>
          <Picture />
          {!isApart && (
            <div
              className="
                absolute inset-x-0 top-0 flex flex-col items-center gap-3
                bg-linear-to-b from-black/80 via-black/55 to-transparent px-6
                pt-3 pb-16
              ">
              <span
                aria-hidden="true"
                className="size-2.5 flex-none rounded-full bg-good"
                title="Look at the lens above"
              />
              <PrompterText rows={kind === 'talk' ? TALK_ROWS : ROWS} />
            </div>
          )}
        </>
      )}
      <Overlay />
    </section>
  );
};

/**
 * shows what camera or microphone send
 * @returns rendered element
 */
const Picture: FC = () => {
  const stream = useRecording((state) => state.stream);
  const problem = useRecording((state) => state.problem);
  const phase = useRecording((state) => state.phase);
  const { kind, hasGhost } = useRecording(({ settings }) => settings);
  const moments = useRecording((state) => state.moments);
  const { open } = useRecordingStore().getState();

  if (problem) {
    return (
      <div
        className="
          absolute inset-0 flex flex-col items-center justify-end gap-3 px-8
          pb-10
        ">
        <p className="max-w-[460px] text-center" role="alert">
          {problem}
        </p>
        <Button onClick={() => void open()}>Try again</Button>
      </div>
    );
  }

  if (kind === 'talk') {
    return null;
  }

  if (kind === 'voice') {
    return (
      <div className="absolute inset-0 flex items-end pb-10">
        <SoundWave isRecording={phase === 'read'} moments={moments} />
      </div>
    );
  }

  return (
    stream && (
      <>
        <CameraView stream={stream} />
        {hasGhost && phase === 'idle' && <Ghost />}
      </>
    )
  );
};

/**
 * shows what happens before and after a recording
 * @returns rendered element
 */
const Overlay: FC = () => {
  const phase = useRecording((state) => state.phase);
  const count = useRecording((state) => state.count);
  const remarks = useRecording((state) => state.remarks);
  const screens = useRecording((state) => state.screens);
  const isGoingOn = useRecording(({ settings }) => settings.kind === 'missing');
  const { keep, start, replay, recordScreen } = useRecordingStore().getState();

  if (screens) {
    return (
      <div
        className="
          absolute inset-0 flex items-center justify-center bg-black/60 p-6
        ">
        <ScreenPicker
          screens={screens}
          onCancel={() => void recordScreen()}
          onPick={(screen) => void recordScreen(screen)}
        />
      </div>
    );
  }

  if (phase === 'count') {
    return (
      <span
        aria-label="Seconds until the recording starts"
        className="
          absolute inset-x-0 bottom-16 text-center text-[96px] leading-none
          font-semibold
        "
        role="timer">
        {count}
      </span>
    );
  }

  if (phase === 'lead') {
    return (
      <div
        className="
          absolute right-4 bottom-4 h-[180px] w-80 overflow-hidden rounded-[8px]
          border border-edge shadow-xl
        ">
        <FilmPicture />
      </div>
    );
  }

  return (
    phase === 'review' && (
      <div className="absolute inset-x-0 bottom-4 flex justify-center px-4">
        <TakeReview
          isGoingOn={isGoingOn}
          remarks={remarks}
          onKeep={() => void keep()}
          onRepeat={() => void start()}
          onReplay={() => void replay()}
        />
      </div>
    )
  );
};
