/**
 * covers a video with a copy of its frame while it stands still
 *
 * A busy browser sometimes finds the right frame but leaves the one before on
 * the screen. A canvas is always drawn, so what is seen is what was asked for.
 * @param video video to cover
 * @returns canvas to lay over the video
 */
export function createStill(video: HTMLVideoElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');

  const update = (): void => {
    canvas.hidden = !video.paused;

    if (!video.paused) {
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')!.drawImage(video, 0, 0);
  };

  // the frame can arrive a moment after the video says that it found it
  const updateTwice = (): void => {
    update();
    video.requestVideoFrameCallback(update);
  };

  canvas.hidden = true;
  video.addEventListener('seeked', updateTwice);
  video.addEventListener('play', () => {
    // the copy stays until the first moving frame replaces it
    video.requestVideoFrameCallback(update);
  });

  return canvas;
}
