import PhotoSwipe from "photoswipe";
import PhotoSwipeLightbox from "photoswipe/lightbox";
import PhotoSwipeAutoplay from "@johnnyxlemonade/photoswipe-autoplay";

const lightbox = new PhotoSwipeLightbox({
  pswpModule: PhotoSwipe,
});
const autoplay = new PhotoSwipeAutoplay(lightbox, {
  countdown: true,
  endAction: "rewind",
  pauseOnInteraction: true,
  playTitle: "Spustit automatické procházení fotografií",
  pauseTitle: "Pozastavit automatické procházení fotografií",
});
const listener = (instance: PhotoSwipeAutoplay) => {
  const isPlaying: boolean = instance.isPlaying();
  console.log(isPlaying);
};

autoplay.on("start", listener);
autoplay.on("stop", listener);
autoplay.off("start", listener);
autoplay.off("stop", listener);

// Preserve writable option fields from the published 0.1.2 declarations.
autoplay.options.autoStart = true;
autoplay.options.loop = false;
autoplay.options.endAction = "close";
// @ts-expect-error Lifecycle events remain limited to start and stop.
autoplay.on("resume", listener);

new PhotoSwipeAutoplay(lightbox, {
  getInterval: (itemData, index) => {
    const source: string | undefined = itemData.src;
    const slideIndex: number = index;
    // @ts-expect-error Known PhotoSwipe fields retain their types.
    const invalidWidth: string = itemData.width;
    return source && slideIndex === 0 ? 2000 : undefined;
  },
});
autoplay.options.getInterval = (_itemData, index) => index === 0 ? 2000 : undefined;
autoplay.options.getInterval = undefined;
// @ts-expect-error Resolver values are numbers, without string coercion.
autoplay.options.getInterval = () => "2000";
// @ts-expect-error Resolver is synchronous.
autoplay.options.getInterval = async () => 2000;
