import type PhotoSwipe from "photoswipe";
import type PhotoSwipeLightbox from "photoswipe/lightbox";

export interface PhotoSwipeAutoplayOptions {
  interval?: number;
  autoStart?: boolean;
  loop?: boolean;
  endAction?: "stop" | "rewind" | "close";
  progressBar?: boolean;
  countdown?: boolean;
  buttonOrder?: number;
  playTitle?: string;
  pauseTitle?: string;
}

export type PhotoSwipeAutoplayEventName = "start" | "stop";
export type PhotoSwipeAutoplayEventListener = (autoplay: PhotoSwipeAutoplay) => void;

export default class PhotoSwipeAutoplay {
  constructor(lightbox: PhotoSwipeLightbox, options?: PhotoSwipeAutoplayOptions);

  readonly lightbox: PhotoSwipeLightbox;
  readonly options: Required<PhotoSwipeAutoplayOptions>;
  pswp?: PhotoSwipe;

  start(): void;
  stop(): void;
  toggle(): void;
  isPlaying(): boolean;
  destroy(): void;
  on(eventName: PhotoSwipeAutoplayEventName, listener: PhotoSwipeAutoplayEventListener): void;
  off(eventName: PhotoSwipeAutoplayEventName, listener: PhotoSwipeAutoplayEventListener): void;
}
