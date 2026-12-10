import PhotoSwipe from "photoswipe";
import PhotoSwipeLightbox from "photoswipe/lightbox";
import PhotoSwipeAutoplay from "@johnnyxlemonade/photoswipe-autoplay";

const lightbox = new PhotoSwipeLightbox({
  pswpModule: PhotoSwipe,
});
const autoplay = new PhotoSwipeAutoplay(lightbox, {
  countdown: true,
  endAction: "rewind",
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
