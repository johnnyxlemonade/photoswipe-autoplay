/**
 * PhotoSwipe Autoplay plugin v0.1.3
 * https://github.com/johnnyxlemonade/photoswipe-autoplay
 *
 * By https://lemonadeframework.cz
 */
import PhotoSwipeAutoplay from "../../photoswipe-autoplay.esm.js";

export class EventEmitter {
  /**
   * Creates an empty listener registry
   */
  constructor() {
    this.listeners = new Map();
  }

  /**
   * Registers a listener for one PhotoSwipe event
   *
   * @param {string} eventName
   * @param {Function} listener
   * @returns {void}
   */
  on(eventName, listener) {
    const listeners = this.listeners.get(eventName) ?? [];
    listeners.push(listener);
    this.listeners.set(eventName, listeners);
  }

  /**
   * Removes a previously registered listener
   *
   * @param {string} eventName
   * @param {Function} listener
   * @returns {void}
   */
  off(eventName, listener) {
    const listeners = this.listeners.get(eventName) ?? [];
    this.listeners.set(eventName, listeners.filter((item) => item !== listener));
  }

  /**
   * Returns the number of listeners registered for one event
   *
   * @param {string} eventName
   * @returns {number}
   */
  listenerCount(eventName) {
    return (this.listeners.get(eventName) ?? []).length;
  }

  /**
   * Emits one event to all registered listeners
   *
   * @param {string} eventName
   * @param {object} [event]
   * @returns {void}
   */
  emit(eventName, event = {}) {
    (this.listeners.get(eventName) ?? []).forEach((listener) => listener(event));
  }
}

class FakeDocument extends EventEmitter {
  /**
   * Creates a visible document stub
   */
  constructor() {
    super();
    this.hidden = false;
  }

  /**
   * Provides the DOM-compatible listener registration used by the plugin
   *
   * @param {string} eventName
   * @param {Function} listener
   * @returns {void}
   */
  addEventListener(eventName, listener) {
    this.on(eventName, listener);
  }

  /**
   * Removes a previously registered document listener
   *
   * @param {string} eventName
   * @param {Function} listener
   * @returns {void}
   */
  removeEventListener(eventName, listener) {
    this.off(eventName, listener);
  }
}

class FakeButton {
  /**
   * Creates an empty button state
   */
  constructor() {
    this.attributes = new Map();
    this.classes = new Set();
    this.styles = new Map();
    this.hidden = false;
    this.removed = false;
    this.offsetWidth = 100;
    this.title = "";
    this.onclick = null;
    this.classList = {
      add: (className) => this.classes.add(className),
      remove: (className) => this.classes.delete(className),
      contains: (className) => this.classes.has(className),
    };
    this.style = {
      setProperty: (name, value) => this.styles.set(name, value),
      getPropertyValue: (name) => this.styles.get(name) ?? "",
    };
  }

  /**
   * Stores one button attribute
   *
   * @param {string} name
   * @param {string} value
   * @returns {void}
   */
  setAttribute(name, value) {
    this.attributes.set(name, value);
  }

  /**
   * Returns one stored button attribute
   *
   * @param {string} name
   * @returns {string|undefined}
   */
  getAttribute(name) {
    return this.attributes.get(name);
  }

  /**
   * Marks the fake element as removed from the document
   *
   * @returns {void}
   */
  remove() {
    this.removed = true;
  }
}

class FakePhotoSwipe extends EventEmitter {
  /**
   * Creates a PhotoSwipe stub with the requested item count
   *
   * @param {number} itemCount
   */
  constructor(itemCount) {
    super();
    this.itemCount = itemCount;
    this.currIndex = 0;
    this.slides = Array.from({ length: itemCount }, (_, index) => ({
      data: {}, index, currZoomLevel: 1, zoomLevels: { initial: 1 },
    }));
    this.currSlide = this.slides[0];
    this.closed = false;
    this.isDestroying = false;
    this.opener = { isOpen: true };
    this.panRunning = false;
    this.scrollShifted = false;
    this.animations = { isPanRunning: () => this.panRunning };
    this.mainScroll = { isShifted: () => this.scrollShifted };
    this.registeredElement = undefined;
    this.registeredElements = new Map();
    this.ui = {
      registerElement: (definition) => {
        this.registeredElements.set(definition.name, definition);
        if (definition.name === "autoplay") {
          this.registeredElement = definition;
        }
      },
    };
  }

  /**
   * Returns the number of gallery items
   *
   * @returns {number}
   */
  getNumItems() {
    return this.itemCount;
  }

  /**
   * Moves to an item and emits the PhotoSwipe change event
   *
   * @param {number} index
   * @returns {void}
   */
  goTo(index) {
    this.currIndex = index;
    this.currSlide = this.slides[index];
    this.emit("change");
  }

  /**
   * Closes the PhotoSwipe instance
   *
   * @returns {void}
   */
  close() {
    this.closed = true;
    this.emit("close");
  }
}

/**
 * Opens a fake PhotoSwipe instance and initializes its autoplay button
 *
 * @param {object} [options]
 * @param {number} [itemCount]
 * @returns {{ autoplay: PhotoSwipeAutoplay, button: FakeButton, lightbox: EventEmitter, photoSwipe: FakePhotoSwipe, progressElement: FakeButton }}
 */
export function openAutoplay(options = {}, itemCount = 3) {
  const lightbox = new EventEmitter();
  const autoplay = new PhotoSwipeAutoplay(lightbox, options);
  const { button, photoSwipe, progressElement } = openPhotoSwipe(lightbox, itemCount);

  return {
    autoplay,
    button,
    lightbox,
    photoSwipe,
    progressElement,
  };
}

/**
 * Opens one PhotoSwipe core instance for an existing lightbox
 *
 * @param {EventEmitter} lightbox
 * @param {number} [itemCount]
 * @returns {{ button: FakeButton, photoSwipe: FakePhotoSwipe, progressElement: FakeButton }}
 */
export function openPhotoSwipe(lightbox, itemCount = 3) {
  const photoSwipe = new FakePhotoSwipe(itemCount);
  const button = new FakeButton();

  lightbox.pswp = photoSwipe;
  lightbox.emit("uiRegister");
  const progressElement = new FakeButton();
  photoSwipe.registeredElements.get("autoplay-progress")?.onInit(progressElement, photoSwipe);
  photoSwipe.registeredElement.onInit(button, photoSwipe);
  button.onclick = () => photoSwipe.registeredElement.onClick();

  return { button, photoSwipe, progressElement };
}

/**
 * Installs an isolated document stub for one test
 *
 * @param {import("node:test").TestContext} context
 * @returns {FakeDocument}
 */
export function installDocument(context) {
  const originalDocument = globalThis.document;
  const originalRequestFrame = globalThis.requestAnimationFrame;
  const originalCancelFrame = globalThis.cancelAnimationFrame;
  const frames = new Map();
  let frameId = 0;
  globalThis.requestAnimationFrame = (callback) => {
    frames.set(++frameId, callback);
    return frameId;
  };
  globalThis.cancelAnimationFrame = (id) => frames.delete(id);
  const fakeDocument = new FakeDocument();
  fakeDocument.frame = () => {
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach((callback) => callback());
  };
  fakeDocument.frameCount = () => frames.size;
  globalThis.document = fakeDocument;
  context.after(() => {
    globalThis.document = originalDocument;
    globalThis.requestAnimationFrame = originalRequestFrame;
    globalThis.cancelAnimationFrame = originalCancelFrame;
  });

  return fakeDocument;
}
