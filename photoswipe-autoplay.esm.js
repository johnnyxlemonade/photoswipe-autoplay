/**
 * PhotoSwipe Autoplay plugin v0.1.3
 * https://github.com/johnnyxlemonade/photoswipe-autoplay
 *
 * By https://lemonadeframework.cz
 */

/** @typedef {import("photoswipe").default} PhotoSwipe */
/** @typedef {import("photoswipe").SlideData} SlideData */
/** @typedef {import("photoswipe/lightbox").default} PhotoSwipeLightbox */

/**
 * @typedef {Object} PhotoSwipeAutoplayOptions
 * @property {number} [interval]
 * @property {(itemData: SlideData, index: number) => number|undefined} [getInterval]
 * @property {boolean} [autoStart]
 * @property {boolean} [loop]
 * @property {"stop"|"rewind"|"close"} [endAction]
 * @property {boolean} [progressBar]
 * @property {boolean} [countdown]
 * @property {boolean} [pauseOnInteraction]
 * @property {number} [buttonOrder]
 * @property {string} [playTitle]
 * @property {string} [pauseTitle]
 */

/** @typedef {"start"|"stop"} PhotoSwipeAutoplayEventName */
/** @typedef {(autoplay: PhotoSwipeAutoplay) => void} PhotoSwipeAutoplayEventListener */

/** @type {Required<Omit<PhotoSwipeAutoplayOptions, "getInterval">>} */
const defaultOptions = {
  interval: 5000,
  autoStart: false,
  loop: true,
  endAction: "stop",
  progressBar: true,
  countdown: false,
  pauseOnInteraction: true,
  buttonOrder: 15,
  playTitle: "Start autoplay",
  pauseTitle: "Pause autoplay",
};

const buttonIcon = '<circle class="pswp__autoplay-ring-track" cx="16" cy="16" r="13"/>'
  + '<circle class="pswp__autoplay-ring-value" cx="16" cy="16" r="13"/>'
  + '<path class="pswp__autoplay-play" d="M11 8.5v15l12-7.5z"/>'
  + '<path class="pswp__autoplay-pause" d="M10 9h4v14h-4zm8 0h4v14h-4z"/>';

class PhotoSwipeAutoplay {
  /**
   * Registers autoplay before the PhotoSwipe lightbox is initialized
   *
   * @param {PhotoSwipeLightbox} lightbox
   * @param {PhotoSwipeAutoplayOptions} [options]
   */
  constructor(lightbox, options = {}) {
    this.lightbox = lightbox;
    this.options = {
      ...defaultOptions,
      ...options,
    };
    this.pswp = /** @type {PhotoSwipe|undefined} */ (undefined);
    this.button = /** @type {HTMLElement|undefined} */ (undefined);
    this.progressElement = /** @type {HTMLElement|undefined} */ (undefined);
    this.timer = /** @type {ReturnType<typeof globalThis.setTimeout>|undefined} */ (undefined);
    this.countdownTimer = /** @type {ReturnType<typeof globalThis.setTimeout>|undefined} */ (undefined);
    this.countdownSeconds = 0;
    this.activePointerCount = 0;
    /** @type {Set<string>} */
    this.suspendReasons = new Set();
    this.settleFrame = /** @type {number|undefined} */ (undefined);
    this.playing = false;
    /** @type {Record<PhotoSwipeAutoplayEventName, Set<PhotoSwipeAutoplayEventListener>>} */
    this.eventListeners = {
      start: new Set(),
      stop: new Set(),
    };
    /** @type {{ autoplay: PhotoSwipeAutoplay|undefined }} */
    this.uiContext = { autoplay: this };
    this.visibilityListenerAttached = false;
    this.handleUiRegister = this.registerUi.bind(this);
    this.handlePhotoSwipeChange = this.scheduleNext.bind(this);
    this.handlePhotoSwipeClose = this.stop.bind(this);
    this.handlePhotoSwipeDestroy = this.destroyPhotoSwipeState.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handleMotionUpdate = this.handleMotionUpdate.bind(this);
    this.reconcileScheduling = this.reconcileScheduling.bind(this);
    this.handleVisibilityChange = this.handleVisibilityChange.bind(this);

    this.validateOptions();
    this.lightbox.on("uiRegister", this.handleUiRegister);
  }

  /**
   * Validates options that affect autoplay scheduling
   *
   * @returns {void}
   */
  validateOptions() {
    if (!Number.isFinite(this.options.interval) || this.options.interval <= 0) {
      throw new RangeError("PhotoSwipe autoplay interval must be a positive number");
    }
    if (!["stop", "rewind", "close"].includes(this.options.endAction)) {
      throw new RangeError("PhotoSwipe autoplay endAction must be stop, rewind, or close");
    }
  }

  /**
   * Registers autoplay UI for the currently opened PhotoSwipe instance
   *
   * @returns {void}
   */
  registerUi() {
    const photoSwipe = this.lightbox.pswp;
    if (photoSwipe === undefined) {
      return;
    }

    this.destroyPhotoSwipeState();
    this.pswp = photoSwipe;

    if (this.options.progressBar) {
      this.registerProgressBar(photoSwipe);
    }
    this.registerButton(photoSwipe);
  }

  /**
   * Registers the autoplay button in the PhotoSwipe toolbar
   *
   * @param {PhotoSwipe} photoSwipe
   * @returns {void}
   */
  registerButton(photoSwipe) {
    const ui = /** @type {NonNullable<PhotoSwipe["ui"]>} */ (photoSwipe.ui);
    const { uiContext } = this;
    ui.registerElement({
      name: "autoplay",
      className: "pswp__button--autoplay",
      title: this.options.playTitle,
      ariaLabel: this.options.playTitle,
      order: this.options.buttonOrder,
      isButton: true,
      html: {
        isCustomSVG: true,
        inner: buttonIcon,
      },
      onInit: (element, currentPhotoSwipe) => {
        uiContext.autoplay?.initializeButton(element, currentPhotoSwipe);
      },
      onClick: () => uiContext.autoplay?.toggle(),
    });
  }

  /**
   * Registers the optional progress bar in the PhotoSwipe root
   *
   * @param {PhotoSwipe} photoSwipe
   * @returns {void}
   */
  registerProgressBar(photoSwipe) {
    const ui = /** @type {NonNullable<PhotoSwipe["ui"]>} */ (photoSwipe.ui);
    const { uiContext } = this;
    ui.registerElement({
      name: "autoplay-progress",
      className: "pswp__autoplay-progress",
      appendTo: "root",
      order: 0,
      onInit: (element) => {
        const autoplay = uiContext.autoplay;
        if (autoplay === undefined) {
          return;
        }

        autoplay.progressElement = element;
        element.setAttribute("aria-hidden", "true");
        element.style.setProperty(
          "--pswp-autoplay-duration",
          `${autoplay.options.interval}ms`,
        );
      },
    });
  }

  /**
   * Initializes button state and listeners for one opened PhotoSwipe instance
   *
   * @param {HTMLElement} element
   * @param {PhotoSwipe} photoSwipe
   * @returns {void}
   */
  initializeButton(element, photoSwipe) {
    this.pswp = photoSwipe;
    this.button = element;
    element.hidden = photoSwipe.getNumItems() <= 1;
    if (element.hidden) {
      element.classList.add("pswp__hidden");
    }
    if (this.options.countdown) {
      element.classList.add("pswp__button--autoplay-countdown");
      element.style.setProperty("--pswp-autoplay-duration", `${this.options.interval}ms`);
    }
    this.updateButton();
    this.attachVisibilityListener();

    photoSwipe.on("change", this.handlePhotoSwipeChange);
    photoSwipe.on("close", this.handlePhotoSwipeClose);
    photoSwipe.on("destroy", this.handlePhotoSwipeDestroy);
    photoSwipe.on("openingAnimationEnd", this.reconcileScheduling);
    if (this.options.pauseOnInteraction) {
      photoSwipe.on("pointerDown", this.handlePointerDown);
      photoSwipe.on("pointerUp", this.handlePointerUp);
      photoSwipe.on("beforeZoomTo", this.handleMotionUpdate);
      photoSwipe.on("zoomPanUpdate", this.handleMotionUpdate);
      photoSwipe.on("moveMainScroll", this.handleMotionUpdate);
    }

    if (this.options.autoStart) {
      this.start();
    }
  }

  /**
   * Pauses scheduling while the browser document is hidden
   *
   * @returns {void}
   */
  handleVisibilityChange() {
    this.reconcileScheduling();
  }

  /**
   * Adds the document visibility listener for the opened gallery
   *
   * @returns {void}
   */
  attachVisibilityListener() {
    if (typeof document === "undefined" || this.visibilityListenerAttached) {
      return;
    }

    document.addEventListener("visibilitychange", this.handleVisibilityChange);
    this.visibilityListenerAttached = true;
  }

  /**
   * Suspends autoplay while one or more pointers interact with PhotoSwipe
   *
   * @param {{ originalEvent: PointerEvent|TouchEvent|MouseEvent }} event
   * @returns {void}
   */
  handlePointerDown(event) {
    this.activePointerCount = this.getActivePointerCount(event.originalEvent, true);
    this.reconcileScheduling();
  }

  /**
   * Waits for PhotoSwipe to finish processing the release and any resulting motion
   *
   * @param {{ originalEvent: PointerEvent|TouchEvent|MouseEvent }} event
   * @returns {void}
   */
  handlePointerUp(event) {
    this.activePointerCount = this.getActivePointerCount(event.originalEvent, false);
    if (this.activePointerCount === 0) {
      this.handleMotionUpdate();
    }
  }

  /**
   * Events may fire before PhotoSwipe starts or removes an animation.
   * Keep a suspension until the next frame can inspect the completed event turn.
   *
   * @returns {void}
   */
  handleMotionUpdate() {
    this.suspendReasons.add("settling");
    this.reconcileScheduling();
  }

  /**
   * Reports whether the current slide is enlarged above its initial zoom level
   *
   * @returns {boolean}
   */
  isCurrentSlideZoomed() {
    const slide = this.pswp?.currSlide;
    return slide !== undefined && slide.currZoomLevel > slide.zoomLevels.initial;
  }

  /**
   * Returns the number of pointers that remain active after a pointer event
   *
   * @param {PointerEvent|TouchEvent|MouseEvent} event
   * @param {boolean} isPointerDown
   * @returns {number}
   */
  getActivePointerCount(event, isPointerDown) {
    if ("touches" in event) {
      return event.touches.length;
    }

    return isPointerDown
      ? this.activePointerCount + 1
      : Math.max(0, this.activePointerCount - 1);
  }

  /**
   * Removes listeners and state owned by the current PhotoSwipe instance
   *
   * @returns {void}
   */
  destroyPhotoSwipeState() {
    const photoSwipe = this.pswp;
    if (photoSwipe !== undefined) {
      photoSwipe.off("change", this.handlePhotoSwipeChange);
      photoSwipe.off("close", this.handlePhotoSwipeClose);
      photoSwipe.off("destroy", this.handlePhotoSwipeDestroy);
      photoSwipe.off("pointerDown", this.handlePointerDown);
      photoSwipe.off("pointerUp", this.handlePointerUp);
      photoSwipe.off("beforeZoomTo", this.handleMotionUpdate);
      photoSwipe.off("zoomPanUpdate", this.handleMotionUpdate);
      photoSwipe.off("moveMainScroll", this.handleMotionUpdate);
      photoSwipe.off("openingAnimationEnd", this.reconcileScheduling);
    }

    this.clearTimers();
    if (typeof document !== "undefined" && this.visibilityListenerAttached) {
      document.removeEventListener("visibilitychange", this.handleVisibilityChange);
    }

    this.cancelSettleFrame();
    this.suspendReasons.clear();
    this.visibilityListenerAttached = false;
    this.activePointerCount = 0;
    this.playing = false;
    this.button = undefined;
    this.progressElement = undefined;
    this.pswp = undefined;
  }

  /**
   * Starts autoplay when the gallery contains more than one item
   *
   * @returns {void}
   */
  start() {
    if (this.pswp === undefined || this.pswp.getNumItems() <= 1) {
      return;
    }
    if (this.playing) {
      this.scheduleNext();
      return;
    }

    this.playing = true;
    this.updateButton();
    this.emit("start");
    this.scheduleNext();
  }

  /**
   * Stops autoplay and clears the pending transition
   *
   * @returns {void}
   */
  stop() {
    const wasPlaying = this.playing;
    this.playing = false;
    this.cancelSettleFrame();
    this.clearTimers();
    this.resetIndicators();
    this.updateButton();

    if (wasPlaying && this.pswp !== undefined) {
      this.emit("stop");
    }
  }

  /**
   * Toggles autoplay between the running and stopped states
   *
   * @returns {void}
   */
  toggle() {
    if (this.playing) {
      this.stop();
    } else {
      this.start();
    }
  }

  /**
   * Reports whether autoplay is enabled, including temporary suspension
   *
   * @returns {boolean}
   */
  isPlaying() {
    return this.playing;
  }

  /**
   * Permanently detaches autoplay from the lightbox and its current UI
   *
   * @returns {void}
   */
  destroy() {
    this.lightbox.off("uiRegister", this.handleUiRegister);
    if (this.button !== undefined) {
      this.button.onclick = null;
    }
    this.button?.remove();
    this.progressElement?.remove();
    this.destroyPhotoSwipeState();
    this.uiContext.autoplay = undefined;
    this.eventListeners.start.clear();
    this.eventListeners.stop.clear();
  }

  /**
   * Registers a lifecycle listener
   *
   * @param {PhotoSwipeAutoplayEventName} eventName
   * @param {PhotoSwipeAutoplayEventListener} listener
   * @returns {void}
   */
  on(eventName, listener) {
    this.eventListeners[eventName].add(listener);
  }

  /**
   * Removes a lifecycle listener
   *
   * @param {PhotoSwipeAutoplayEventName} eventName
   * @param {PhotoSwipeAutoplayEventListener} listener
   * @returns {void}
   */
  off(eventName, listener) {
    this.eventListeners[eventName].delete(listener);
  }

  /**
   * Updates the accessible state and label of the autoplay button
   *
   * @returns {void}
   */
  updateButton() {
    if (this.button === undefined) {
      return;
    }

    const title = this.playing ? this.options.pauseTitle : this.options.playTitle;
    this.button.setAttribute("aria-pressed", String(this.playing));
    this.button.setAttribute("aria-label", title);
    this.button.title = title;
  }

  /**
   * Restarts all enabled progress indicators using the scheduled interval
   *
   * @param {number} interval
   * @returns {void}
   */
  startIndicators(interval) {
    this.startProgressBar(interval);
    if (this.options.countdown) {
      this.startCountdown(interval);
    }
  }

  /**
   * Restarts the bottom progress bar
   *
   * @param {number} interval
   * @returns {void}
   */
  startProgressBar(interval) {
    if (this.progressElement === undefined) {
      return;
    }

    this.progressElement.style.setProperty("--pswp-autoplay-duration", `${interval}ms`);
    void this.progressElement.offsetWidth;
    this.progressElement.classList.add("is-running");
  }

  /**
   * Starts the visual countdown in the autoplay button
   *
   * @param {number} interval
   * @returns {void}
   */
  startCountdown(interval) {
    const button = /** @type {HTMLElement} */ (this.button);
    button.style.setProperty("--pswp-autoplay-duration", `${interval}ms`);
    this.countdownSeconds = Math.ceil(interval / 1000);
    this.updateCountdown(button);
    void button.offsetWidth;
    button.classList.add("is-counting");

    if (this.countdownSeconds > 1) {
      const firstTickDelay = interval - ((this.countdownSeconds - 1) * 1000);
      this.countdownTimer = globalThis.setTimeout(
        () => this.tickCountdown(),
        firstTickDelay,
      );
    }
  }

  /**
   * Updates the remaining whole seconds and schedules the next update
   *
   * @returns {void}
   */
  tickCountdown() {
    const button = /** @type {HTMLElement} */ (this.button);
    this.countdownSeconds -= 1;
    this.updateCountdown(button);

    if (this.countdownSeconds > 1) {
      this.countdownTimer = globalThis.setTimeout(() => this.tickCountdown(), 1000);
    } else {
      this.countdownTimer = undefined;
    }
  }

  /**
   * Writes the visual countdown without exposing it to assistive technology
   *
   * @param {HTMLElement} button
   * @returns {void}
   */
  updateCountdown(button) {
    button.setAttribute("data-autoplay-countdown", String(this.countdownSeconds));
  }

  /**
   * Returns all progress indicators to their initial state
   *
   * @returns {void}
   */
  resetIndicators() {
    this.progressElement?.classList.remove("is-running");
    this.button?.classList.remove("is-counting");
  }

  /**
   * Schedules the next slide while autoplay may continue
   *
   * @returns {void}
   */
  scheduleNext() {
    this.cancelSettleFrame();
    this.clearTimers();
    this.resetIndicators();
    this.reconcileScheduling();
  }

  /**
   * Adds or removes one independent reason without starting a timer mid-update.
   *
   * @param {string} reason
   * @param {boolean} suspended
   * @returns {void}
   */
  setSuspended(reason, suspended) {
    if (suspended) {
      this.suspendReasons.add(reason);
    } else {
      this.suspendReasons.delete(reason);
    }
  }

  /**
   * Reads current PhotoSwipe state, including immediately before navigation.
   * isPanRunning and isShifted are typed core methods in PhotoSwipe 5.3+.
   * No animation callbacks or private animation lists are modified.
   *
   * @returns {boolean}
   */
  canScheduleNext() {
    const photoSwipe = this.pswp;
    this.setSuspended("hidden", typeof document !== "undefined" && document.hidden);
    if (photoSwipe === undefined) {
      return false;
    }

    this.setSuspended("opening", !photoSwipe.opener.isOpen);
    this.setSuspended("closing", photoSwipe.isDestroying);
    this.setSuspended("pointer", this.options.pauseOnInteraction && this.activePointerCount > 0);
    this.setSuspended("zoom", this.options.pauseOnInteraction && this.isCurrentSlideZoomed());
    this.setSuspended("motion", this.options.pauseOnInteraction && (
      photoSwipe.animations.isPanRunning() || photoSwipe.mainScroll.isShifted()
    ));
    return this.playing && this.suspendReasons.size === 0;
  }

  /**
   * Owns scheduling: repeated notifications never restart an existing interval.
   * Only a slide change or explicit start requests a restart via scheduleNext.
   *
   * @returns {void}
   */
  reconcileScheduling() {
    const slide = this.pswp?.currSlide;
    if (this.canScheduleNext() && slide !== undefined) {
      if (this.timer === undefined) {
        const interval = this.getSlideInterval(slide.data, slide.index);
        this.timer = globalThis.setTimeout(() => this.advance(), interval);
        this.startIndicators(interval);
      }
    } else {
      this.clearTimers();
      this.resetIndicators();
    }

    if (this.playing
        && !this.suspendReasons.has("hidden")
        && !this.suspendReasons.has("pointer")
        && (this.suspendReasons.has("settling") || this.suspendReasons.has("motion"))) {
      if (this.settleFrame === undefined) {
        this.settleFrame = globalThis.requestAnimationFrame(() => {
          this.settleFrame = undefined;
          this.suspendReasons.delete("settling");
          this.reconcileScheduling();
        });
      }
    } else {
      this.cancelSettleFrame();
    }
  }

  /**
   * Resolves one complete interval; invalid overrides use the global fallback.
   * Resolver exceptions propagate before any timer or indicator is started.
   *
   * @param {SlideData} itemData
   * @param {number} index
   * @returns {number}
   */
  getSlideInterval(itemData, index) {
    const interval = this.options.getInterval?.(itemData, index);
    return typeof interval === "number" && Number.isFinite(interval) && interval > 0
      ? interval
      : this.options.interval;
  }

  /** @returns {void} */
  cancelSettleFrame() {
    if (this.settleFrame !== undefined) {
      globalThis.cancelAnimationFrame(this.settleFrame);
      this.settleFrame = undefined;
    }
  }

  /**
   * Advances to the next slide or stops at the end of a non-looping gallery
   *
   * @returns {void}
   */
  advance() {
    this.timer = undefined;
    const photoSwipe = this.pswp;
    if (photoSwipe === undefined || !this.canScheduleNext()) {
      this.reconcileScheduling();
      return;
    }

    const itemCount = photoSwipe.getNumItems();
    const nextIndex = photoSwipe.currIndex + 1;
    if (nextIndex < itemCount) {
      photoSwipe.goTo(nextIndex);
      return;
    }
    if (this.options.loop) {
      photoSwipe.goTo(0);
      return;
    }

    this.applyEndAction(photoSwipe);
  }

  /**
   * Applies the configured action after the final slide
   *
   * @param {PhotoSwipe} photoSwipe
   * @returns {void}
   */
  applyEndAction(photoSwipe) {
    this.stop();

    if (this.options.endAction === "rewind") {
      photoSwipe.goTo(0);
    } else if (this.options.endAction === "close") {
      photoSwipe.close();
    }
  }

  /**
   * Clears pending autoplay and countdown transitions
   *
   * @returns {void}
   */
  clearTimers() {
    if (this.timer !== undefined) {
      globalThis.clearTimeout(this.timer);
      this.timer = undefined;
    }
    if (this.countdownTimer !== undefined) {
      globalThis.clearTimeout(this.countdownTimer);
      this.countdownTimer = undefined;
    }
  }

  /**
   * Notifies lifecycle listeners
   *
   * @param {PhotoSwipeAutoplayEventName} eventName
   * @returns {void}
   */
  emit(eventName) {
    this.eventListeners[eventName].forEach((listener) => listener(this));
  }
}

export default PhotoSwipeAutoplay;
