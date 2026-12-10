/**
 * PhotoSwipe Autoplay plugin v0.1.0
 * https://github.com/johnnyxlemonade/photoswipe-autoplay
 *
 * By https://lemonadeframework.cz
 */
import assert from "node:assert/strict";
import test from "node:test";
import PhotoSwipeAutoplay from "../photoswipe-autoplay.esm.js";
import {
  EventEmitter,
  installDocument,
  openAutoplay,
  openPhotoSwipe,
} from "./helpers/photoswipe-fakes.js";

test("registers an accessible PhotoSwipe toolbar button", (context) => {
  installDocument(context);
  const { autoplay, button, photoSwipe } = openAutoplay({
    playTitle: "Play gallery",
    pauseTitle: "Pause gallery",
  });

  assert.equal(photoSwipe.registeredElement.name, "autoplay");
  assert.equal(photoSwipe.registeredElement.order, 15);
  assert.match(photoSwipe.registeredElement.html.inner, /pswp__autoplay-ring-value/);
  assert.equal(button.getAttribute("aria-pressed"), "false");
  assert.equal(button.getAttribute("aria-label"), "Play gallery");

  photoSwipe.registeredElement.onClick();
  assert.equal(autoplay.isPlaying(), true);
  assert.equal(button.getAttribute("aria-pressed"), "true");
  assert.equal(button.getAttribute("aria-label"), "Pause gallery");
  photoSwipe.registeredElement.onClick();
  assert.equal(autoplay.isPlaying(), false);
});

test("advances and loops after the configured interval", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe } = openAutoplay({ interval: 1000 });

  autoplay.start();
  autoplay.start();
  context.mock.timers.tick(1000);
  assert.equal(photoSwipe.currIndex, 1);

  context.mock.timers.tick(1000);
  context.mock.timers.tick(1000);
  assert.equal(photoSwipe.currIndex, 0);
  autoplay.stop();
});

test("pauses scheduling while the document is hidden", (context) => {
  const fakeDocument = installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe, progressElement } = openAutoplay({ interval: 1000 });

  autoplay.start();
  fakeDocument.hidden = true;
  fakeDocument.emit("visibilitychange");
  context.mock.timers.tick(2000);
  assert.equal(photoSwipe.currIndex, 0);
  assert.equal(progressElement.classList.contains("is-running"), false);

  fakeDocument.hidden = false;
  fakeDocument.emit("visibilitychange");
  context.mock.timers.tick(1000);
  assert.equal(photoSwipe.currIndex, 1);
  assert.equal(progressElement.classList.contains("is-running"), true);
  autoplay.stop();
});

test("stops at the final item when looping is disabled", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe } = openAutoplay({ interval: 1000, loop: false });
  photoSwipe.currIndex = 2;

  autoplay.start();
  context.mock.timers.tick(1000);

  assert.equal(photoSwipe.currIndex, 2);
  assert.equal(autoplay.isPlaying(), false);
});

test("rewinds to the first item after the final interval", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe } = openAutoplay({
    endAction: "rewind",
    interval: 1000,
    loop: false,
  });
  photoSwipe.currIndex = 2;

  autoplay.start();
  context.mock.timers.tick(1000);

  assert.equal(photoSwipe.currIndex, 0);
  assert.equal(autoplay.isPlaying(), false);
});

test("starts automatically and closes PhotoSwipe after the final interval", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe } = openAutoplay({
    autoStart: true,
    endAction: "close",
    interval: 1000,
    loop: false,
  });
  photoSwipe.currIndex = 2;

  context.mock.timers.tick(1000);

  assert.equal(photoSwipe.closed, true);
  assert.equal(autoplay.isPlaying(), false);
});

test("keeps multiple gallery instances isolated", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const first = openAutoplay({ interval: 1000 });
  const second = openAutoplay({ interval: 1000 });

  first.autoplay.start();
  context.mock.timers.tick(1000);

  assert.equal(first.photoSwipe.currIndex, 1);
  assert.equal(second.photoSwipe.currIndex, 0);
  assert.equal(second.autoplay.isPlaying(), false);
  first.autoplay.stop();
});

test("starts automatically and respects the configured button order", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, button, photoSwipe } = openAutoplay({
    autoStart: true,
    buttonOrder: 8,
    interval: 1000,
  });

  assert.equal(autoplay.isPlaying(), true);
  assert.equal(photoSwipe.registeredElement.order, 8);
  assert.equal(button.getAttribute("aria-pressed"), "true");
  autoplay.stop();
});

test("hides and disables autoplay for a single-item gallery", (context) => {
  installDocument(context);
  const { autoplay, button, photoSwipe } = openAutoplay({}, 1);

  autoplay.start();

  assert.equal(button.hidden, true);
  assert.equal(autoplay.isPlaying(), false);
});

test("rejects invalid scheduling options", () => {
  const lightbox = new EventEmitter();

  assert.throws(
    () => new PhotoSwipeAutoplay(lightbox, { interval: 0 }),
    { name: "RangeError" },
  );
  assert.throws(
    () => new PhotoSwipeAutoplay(lightbox, { interval: Number.NaN }),
    { name: "RangeError" },
  );
  assert.throws(
    () => new PhotoSwipeAutoplay(lightbox, { endAction: "repeat" }),
    { name: "RangeError" },
  );
});

test("stopping clears the pending transition and emits lifecycle events", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe } = openAutoplay({ interval: 1000 });
  const events = [];
  const onStart = (instance) => events.push(["start", instance]);
  const onStop = (instance) => events.push(["stop", instance]);

  autoplay.on("start", onStart);
  autoplay.on("stop", onStop);

  autoplay.start();
  autoplay.stop();
  context.mock.timers.tick(1000);

  assert.equal(photoSwipe.currIndex, 0);
  assert.equal(autoplay.isPlaying(), false);
  assert.deepEqual(
    events,
    [["start", autoplay], ["stop", autoplay]],
  );

  autoplay.off("start", onStart);
  autoplay.off("stop", onStop);
  autoplay.start();
  autoplay.stop();
  assert.equal(events.length, 2);
});

test("closing the lightbox stops autoplay", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe } = openAutoplay({ interval: 1000 });

  autoplay.start();
  photoSwipe.emit("close");
  context.mock.timers.tick(1000);

  assert.equal(photoSwipe.currIndex, 0);
  assert.equal(autoplay.isPlaying(), false);
});

test("destroying PhotoSwipe clears timers and document listeners", (context) => {
  const fakeDocument = installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe } = openAutoplay({ interval: 1000 });

  autoplay.start();
  assert.equal(fakeDocument.listenerCount("visibilitychange"), 1);

  photoSwipe.emit("destroy");
  context.mock.timers.tick(1000);

  assert.equal(fakeDocument.listenerCount("visibilitychange"), 0);
  assert.equal(photoSwipe.currIndex, 0);
  assert.equal(autoplay.isPlaying(), false);
});

test("destroy permanently detaches plugin resources and is idempotent", (context) => {
  const fakeDocument = installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const {
    autoplay,
    button,
    lightbox,
    photoSwipe,
    progressElement,
  } = openAutoplay({ countdown: true, interval: 1000 });
  const listener = () => {};

  autoplay.on("start", listener);
  autoplay.on("stop", listener);
  autoplay.start();

  assert.equal(lightbox.listenerCount("uiRegister"), 1);
  assert.equal(photoSwipe.listenerCount("change"), 1);
  assert.equal(photoSwipe.listenerCount("close"), 1);
  assert.equal(photoSwipe.listenerCount("destroy"), 1);
  assert.equal(fakeDocument.listenerCount("visibilitychange"), 1);
  assert.equal(typeof button.onclick, "function");

  autoplay.destroy();
  autoplay.destroy();
  photoSwipe.registeredElement.onInit(button, photoSwipe);
  photoSwipe.registeredElement.onClick();
  photoSwipe.registeredElements.get("autoplay-progress").onInit(
    progressElement,
    photoSwipe,
  );
  context.mock.timers.tick(2000);

  assert.equal(lightbox.listenerCount("uiRegister"), 0);
  assert.equal(photoSwipe.listenerCount("change"), 0);
  assert.equal(photoSwipe.listenerCount("close"), 0);
  assert.equal(photoSwipe.listenerCount("destroy"), 0);
  assert.equal(fakeDocument.listenerCount("visibilitychange"), 0);
  assert.equal(photoSwipe.currIndex, 0);
  assert.equal(autoplay.isPlaying(), false);
  assert.equal(autoplay.pswp, undefined);
  assert.equal(button.removed, true);
  assert.equal(button.onclick, null);
  assert.equal(progressElement.removed, true);
  assert.equal(autoplay.uiContext.autoplay, undefined);
  assert.equal(autoplay.eventListeners.start.size, 0);
  assert.equal(autoplay.eventListeners.stop.size, 0);
});

test("resets the interval after a manual slide change", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe } = openAutoplay({ interval: 1000 });

  autoplay.start();
  context.mock.timers.tick(900);
  photoSwipe.goTo(1);
  context.mock.timers.tick(999);
  assert.equal(photoSwipe.currIndex, 1);

  context.mock.timers.tick(1);
  assert.equal(photoSwipe.currIndex, 2);
  autoplay.stop();
});

test("reinitializes cleanly when the same lightbox is opened again", (context) => {
  const fakeDocument = installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const lightbox = new EventEmitter();
  const autoplay = new PhotoSwipeAutoplay(lightbox, { interval: 1000 });
  const first = openPhotoSwipe(lightbox);

  autoplay.start();
  first.photoSwipe.emit("destroy");
  const second = openPhotoSwipe(lightbox);

  assert.equal(autoplay.isPlaying(), false);
  assert.equal(second.button.getAttribute("aria-pressed"), "false");
  assert.equal(fakeDocument.listenerCount("visibilitychange"), 1);

  autoplay.start();
  context.mock.timers.tick(1000);
  assert.equal(second.photoSwipe.currIndex, 1);
  autoplay.stop();
});

test("animates and resets the optional progress bar", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, progressElement } = openAutoplay({ interval: 1250 });

  assert.equal(progressElement.getAttribute("aria-hidden"), "true");
  assert.equal(
    progressElement.style.getPropertyValue("--pswp-autoplay-duration"),
    "1250ms",
  );
  autoplay.attachVisibilityListener();

  autoplay.start();
  assert.equal(progressElement.classList.contains("is-running"), true);

  autoplay.stop();
  assert.equal(progressElement.classList.contains("is-running"), false);
});

test("updates and resets the optional circular countdown", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, button } = openAutoplay({ countdown: true, interval: 2500 });

  assert.equal(button.classList.contains("pswp__button--autoplay-countdown"), true);
  assert.equal(button.style.getPropertyValue("--pswp-autoplay-duration"), "2500ms");

  autoplay.start();
  assert.equal(button.getAttribute("data-autoplay-countdown"), "3");
  assert.equal(button.classList.contains("is-counting"), true);

  context.mock.timers.tick(500);
  assert.equal(button.getAttribute("data-autoplay-countdown"), "2");
  context.mock.timers.tick(1000);
  assert.equal(button.getAttribute("data-autoplay-countdown"), "1");

  autoplay.start();
  context.mock.timers.tick(500);
  autoplay.stop();
  assert.equal(button.classList.contains("is-counting"), false);

  const short = openAutoplay({ countdown: true, interval: 500 });
  short.autoplay.start();
  assert.equal(short.button.getAttribute("data-autoplay-countdown"), "1");
  short.autoplay.stop();
});

test("does not register progress UI when it is disabled", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe } = openAutoplay({ progressBar: false });

  assert.equal(photoSwipe.registeredElements.has("autoplay-progress"), false);
  autoplay.start();
  context.mock.timers.tick(1000);
  autoplay.stop();
});

test("is safe before opening and after destroying PhotoSwipe", () => {
  const lightbox = new EventEmitter();
  const autoplay = new PhotoSwipeAutoplay(lightbox);

  lightbox.emit("uiRegister");
  autoplay.stop();
  autoplay.scheduleNext();
  autoplay.advance();
  autoplay.attachVisibilityListener();

  assert.equal(autoplay.isPlaying(), false);
});
