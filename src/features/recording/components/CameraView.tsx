import { useEffect, useRef, useState } from 'react';

import type { ComponentPropsWithoutRef, FC } from 'react';

/** picture of the camera */
export type CameraViewProps = Omit<
  ComponentPropsWithoutRef<'video'>,
  'children'
> & {
  stream: MediaStream;
};

/** time a camera takes to wake up at most */
const PATIENCE_MILLISECONDS = 4000;

/**
 * shows the camera like a mirror, because that is how people know themselves
 * @param props props of the component
 * @param props.stream what the camera sends
 * @returns rendered element
 */
export const CameraView: FC<CameraViewProps> = ({ stream, ...videoProps }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isLate, setIsLate] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLate(videoRef.current?.videoWidth === 0);
    }, PATIENCE_MILLISECONDS);

    videoRef.current!.srcObject = stream;

    return () => {
      clearTimeout(timer);
    };
  }, [stream]);

  return (
    <>
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        aria-label="Camera picture"
        className="absolute inset-0 size-full -scale-x-100 object-cover"
        onLoadedData={() => {
          setIsLate(false);
        }}
        {...videoProps}
      />
      {isLate && (
        <p
          className="
            absolute inset-x-0 bottom-6 mx-auto max-w-[420px] text-center
            text-dim
          "
          role="status">
          The camera sends no picture. If it is a phone, lock it, keep it close,
          and turn it on its side. Otherwise choose another camera below.
        </p>
      )}
    </>
  );
};
