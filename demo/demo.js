/**
 * PhotoSwipe Autoplay plugin v0.1.3
 * https://github.com/johnnyxlemonade/photoswipe-autoplay
 *
 * By https://lemonadeframework.cz
 */
import PhotoSwipeLightbox from "photoswipe/lightbox";
import PhotoSwipeAutoplay from "../photoswipe-autoplay.esm.js";
import "photoswipe/style.css";
import "../photoswipe-autoplay.css";
import "./demo.css";

/**
 * Reads a boolean option from a gallery data attribute
 *
 * @param {string|undefined} value
 * @param {boolean} fallback
 * @returns {boolean}
 */
function booleanOption(value, fallback) {
  if (value === undefined) {
    return fallback;
  }

  return value === "true";
}

/**
 * Keeps a thumbnail skeleton visible until the image finishes loading
 *
 * @param {HTMLImageElement} image
 * @returns {void}
 */
function initializeThumbnailLoader(image) {
  const item = image.closest("a");
  if (item === null) {
    return;
  }

  const finishLoading = () => {
    image.removeEventListener("load", finishLoading);
    image.removeEventListener("error", finishLoading);
    item.classList.remove("is-loading");
    item.removeAttribute("aria-busy");
  };

  item.classList.add("is-loading");
  item.setAttribute("aria-busy", "true");
  if (image.complete) {
    finishLoading();
    return;
  }

  image.addEventListener("load", finishLoading);
  image.addEventListener("error", finishLoading);
}

/**
 * Initializes one isolated PhotoSwipe gallery and its autoplay plugin
 *
 * @param {HTMLElement} gallery
 * @returns {void}
 */
function initializeGallery(gallery) {
  const interval = Number.parseInt(gallery.dataset.autoplayInterval ?? "5000", 10);
  const lightbox = new PhotoSwipeLightbox({
    gallery,
    children: "a",
    pswpModule: () => import("photoswipe"),
  });

  // This demo maps its own HTML attribute to custom PhotoSwipe item metadata.
  lightbox.addFilter("domItemData", (itemData, _element, linkEl) => {
    const slideInterval = Number(linkEl?.dataset.pswpAutoplayInterval);
    if (Number.isFinite(slideInterval) && slideInterval > 0) {
      itemData.autoplayInterval = slideInterval;
    }
    return itemData;
  });

  new PhotoSwipeAutoplay(lightbox, {
    interval,
    getInterval: (itemData) => itemData.autoplayInterval,
    autoStart: booleanOption(gallery.dataset.autoplayStart, false),
    loop: booleanOption(gallery.dataset.autoplayLoop, true),
    endAction: gallery.dataset.autoplayEndAction ?? "stop",
    progressBar: booleanOption(gallery.dataset.autoplayProgressBar, true),
    countdown: booleanOption(gallery.dataset.autoplayCountdown, false),
    playTitle: gallery.dataset.autoplayPlayTitle ?? "Start autoplay",
    pauseTitle: gallery.dataset.autoplayPauseTitle ?? "Pause autoplay",
  });

  lightbox.init();
}

document.querySelectorAll(".gallery img").forEach((image) => {
  if (image instanceof HTMLImageElement) {
    initializeThumbnailLoader(image);
  }
});

document.querySelectorAll("[data-gallery]").forEach((gallery) => {
  if (gallery instanceof HTMLElement) {
    initializeGallery(gallery);
  }
});
