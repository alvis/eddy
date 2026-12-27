import { getPreviewUrl, PREVIEW_FILES } from '#bridge';
import { toSeconds } from '#film';

import { createStill } from './still';

import type { Box, Film, FrameRate, Source } from '#film';

import type { Look } from './looks';
import type { Deck, DeckPicture, PlaybackPlan } from './plan';

/** elements that play one deck */
interface Player {
  frame: HTMLDivElement;
  /** what the zoom moves inside the frame */
  content: HTMLDivElement;
  media: HTMLImageElement | HTMLVideoElement;
  gain?: GainNode;
}

/** distance from the film at which a source jumps, in seconds */
const JUMP_DISTANCE = 0.12;

/** distance that is left alone, below half a frame of any film */
const DRIFT_LIMIT = 0.008;

/** strongest change of speed that is not heard */
const MAX_SPEED_CHANGE = 0.04;

/** width of the strongest blur as a share of the picture width */
const BLUR_WIDTH = 5;

/** time a change of the volume takes in seconds, to avoid clicks */
const VOLUME_RAMP = 0.004;

/** style of a picture that covers its layer */
const FILL =
  'position:absolute;inset:0;width:100%;height:100%;object-fit:cover';

const PERCENT = 100;

/** middle of a frame, so rounding never shows the one before */
const FRAME_CENTER = 0.5;

/** plays the sources of a film inside an element of the page */
export class FilmPlayer {
  readonly #host: HTMLElement;
  readonly #face: HTMLDivElement;
  readonly #onReady: () => void;
  readonly #players = new Map<string, Player>();
  #sound?: AudioContext;
  #isPlaying = false;

  /**
   * prepares a player
   * @param host element that shows the picture
   * @param onReady called when a source shows the frame it was asked for
   */
  constructor(host: HTMLElement, onReady: () => void) {
    this.#host = host;
    this.#onReady = onReady;
    this.#face = createLayer();
    host.append(this.#face);
  }

  /**
   * shows one moment of a film and plays on from there
   * @param film film to play
   * @param plan sources that are needed
   * @param isPlaying whether the film is moving
   */
  public show(film: Film, plan: PlaybackPlan, isPlaying: boolean): void {
    if (isPlaying && !this.#isPlaying) {
      // sound may be asleep since the film was opened without a click, and it
      // stays that way when the film is closed at once
      void this.#sound?.resume().catch(() => undefined);
    }

    this.#isPlaying = isPlaying;

    const ids = new Set(plan.decks.map(({ id }) => id));

    for (const [id, player] of this.#players) {
      if (ids.has(id)) {
        continue;
      }

      this.#close(player);
      this.#players.delete(id);
    }

    placeBox(this.#face, plan.face.box, film.size);
    this.#face.style.zIndex = String(plan.face.order);
    this.#face.style.background = plan.color ?? '';

    for (const deck of plan.decks) {
      const player = this.#open(deck);

      drawDeck(player, deck.picture, film);
      this.#playSound(player, deck.volume);

      if (player.media instanceof HTMLVideoElement) {
        followFilm(player.media, deck, {
          rate: film.rate,
          isPlaying: isPlaying && deck.isRunning,
        });
      }
    }
  }

  /** stops everything and leaves the page as it was */
  public close(): void {
    for (const player of this.#players.values()) {
      this.#close(player);
    }

    this.#players.clear();
    this.#face.remove();
    void this.#sound?.close();
  }

  /**
   * finds the elements of a deck, or creates them
   * @param deck deck to play
   * @returns its elements
   */
  #open(deck: Deck): Player {
    const existing = this.#players.get(deck.id);

    if (existing) {
      return existing;
    }

    const player = {
      frame: createLayer(),
      content: createLayer(),
      media: createMedia(deck.source),
    };

    // the film may have moved on while the source was looking for its frame
    player.media.addEventListener('seeked', this.#onReady);
    player.content.style.transformOrigin = '0 0';
    player.content.append(player.media);

    if (player.media instanceof HTMLVideoElement) {
      const still = createStill(player.media);

      still.style.cssText = FILL;
      player.content.append(still);
    }

    player.frame.append(player.content);
    (deck.picture?.isFace ? this.#face : this.#host).append(player.frame);
    this.#players.set(deck.id, player);

    return player;
  }

  /**
   * sets how loud a player is
   * @param player player to change
   * @param volume factor for its sound
   */
  #playSound(player: Player, volume: number): void {
    if (!(player.media instanceof HTMLVideoElement)) {
      return;
    }

    if (!player.gain && volume > 0) {
      this.#sound ??= new AudioContext();
      player.gain = this.#sound.createGain();
      player.gain.gain.value = 0;
      this.#sound
        .createMediaElementSource(player.media)
        .connect(player.gain)
        .connect(this.#sound.destination);
    }

    player.media.muted = !player.gain;
    player.gain?.gain.setTargetAtTime(
      volume,
      player.gain.context.currentTime,
      VOLUME_RAMP,
    );
  }

  /**
   * stops a player and frees its source
   * @param player player to close
   */
  #close(player: Player): void {
    player.media.removeEventListener('seeked', this.#onReady);
    player.frame.remove();
    player.gain?.disconnect();

    if (player.media instanceof HTMLVideoElement) {
      player.media.pause();
    }

    player.media.removeAttribute('src');
  }
}

/**
 * creates an element that lies over the whole picture
 * @returns empty element
 */
function createLayer(): HTMLDivElement {
  const layer = document.createElement('div');

  layer.style.cssText = 'position:absolute;inset:0;overflow:hidden';

  return layer;
}

/**
 * creates the element that plays a source
 * @param source source to open
 * @returns image or video, which also plays sound files
 */
function createMedia(source: Source): Player['media'] {
  const isImage = source.kind === 'image';
  const media = document.createElement(isImage ? 'img' : 'video');

  media.crossOrigin = 'anonymous';
  media.style.cssText = FILL;

  if (media instanceof HTMLVideoElement) {
    media.preload = 'auto';
    media.preservesPitch = true;
  }

  media.src = getPreviewUrl(
    source.key,
    isImage ? PREVIEW_FILES.still : PREVIEW_FILES.video,
  );

  return media;
}

/**
 * keeps a video in step with the film
 * @param video video to steer
 * @param deck what it has to show
 * @param film film it belongs to
 * @param film.rate frame rate of the film
 * @param film.isPlaying whether the video moves
 */
function followFilm(
  video: HTMLVideoElement,
  deck: Deck,
  film: { rate: FrameRate; isPlaying: boolean },
): void {
  const { rate, isPlaying } = film;
  const target = toSeconds(deck.sourceFrame + FRAME_CENTER, rate);
  const distance = target - video.currentTime;
  const limit = isPlaying ? JUMP_DISTANCE : toSeconds(FRAME_CENTER, rate) / 2;

  if (Math.abs(distance) > limit && !video.seeking) {
    video.currentTime = target;
  }

  if (isPlaying) {
    video.playbackRate =
      Math.abs(distance) > DRIFT_LIMIT && Math.abs(distance) <= limit
        ? 1 + Math.max(-MAX_SPEED_CHANGE, Math.min(distance, MAX_SPEED_CHANGE))
        : 1;
  }

  if (isPlaying && video.paused) {
    // refused while the source loads, and the next call tries again
    void video.play().catch(() => undefined);
  } else if (!isPlaying && !video.paused) {
    video.pause();
    // the picture may be a frame ahead of the time that the video tells
    video.currentTime = target;
  }
}

/**
 * draws a deck
 * @param player elements of the deck
 * @param picture how it looks, or nothing when it is not visible
 * @param film film it belongs to
 */
function drawDeck(
  player: Player,
  picture: DeckPicture | undefined,
  film: Film,
): void {
  const { frame, content } = player;

  frame.style.visibility = picture ? 'visible' : 'hidden';

  if (!picture) {
    return;
  }

  const { box, order, look, view, isFace } = picture;

  if (isFace) {
    fillWithFilm(frame, box, film.size);
  } else {
    placeBox(frame, box, film.size);
    frame.style.zIndex = String(order);
  }

  drawLook(frame, look);
  content.style.transform = view
    ? `scale(${view.scale}) translate(${-view.left * PERCENT}%, ${-view.top * PERCENT}%)`
    : '';
}

/**
 * applies the look of a transition
 * @param frame element to change
 * @param look how it looks
 */
function drawLook(frame: HTMLElement, look: Look): void {
  const { opacity = 1, shift = 0, scale = 1, reveal = 1, blur = 0 } = look;

  Object.assign(frame.style, {
    opacity: String(opacity),
    transform: `translateX(${shift * PERCENT}%) scale(${scale})`,
    clipPath: `inset(0 ${(1 - reveal) * PERCENT}% 0 0)`,
    filter: blur > 0 ? `blur(${blur * BLUR_WIDTH}cqw)` : '',
  });
}

/**
 * puts an element at a box of the picture
 * @param element element to place
 * @param box box in pixels of the film
 * @param size picture size of the film
 */
function placeBox(element: HTMLElement, box: Box, size: Film['size']): void {
  Object.assign(element.style, {
    inset: 'auto',
    left: `${(box.x / size.width) * PERCENT}%`,
    top: `${(box.y / size.height) * PERCENT}%`,
    width: `${(box.width / size.width) * PERCENT}%`,
    height: `${(box.height / size.height) * PERCENT}%`,
    borderRadius: box.isRound ? '50%' : '0',
  });
}

/**
 * lets the whole film picture cover a box, cut evenly at its sides
 * @param element element inside the box
 * @param box box in pixels of the film
 * @param size picture size of the film
 */
function fillWithFilm(
  element: HTMLElement,
  box: Box,
  size: Film['size'],
): void {
  const scale = Math.max(box.width / size.width, box.height / size.height);
  const width = (size.width * scale) / box.width;
  const height = (size.height * scale) / box.height;

  Object.assign(element.style, {
    inset: 'auto',
    left: `${((1 - width) / 2) * PERCENT}%`,
    top: `${((1 - height) / 2) * PERCENT}%`,
    width: `${width * PERCENT}%`,
    height: `${height * PERCENT}%`,
  });
}
