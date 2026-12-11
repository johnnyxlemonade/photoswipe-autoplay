/**
 * PhotoSwipe Autoplay plugin v0.1.3
 * https://github.com/johnnyxlemonade/photoswipe-autoplay
 *
 * By https://lemonadeframework.cz
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import Slide from "../node_modules/photoswipe/src/js/slide/slide.js";
import Animations from "../node_modules/photoswipe/src/js/util/animations.js";
import MainScroll from "../node_modules/photoswipe/src/js/main-scroll.js";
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
  assert.equal(button.classList.contains("pswp__hidden"), true);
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
  assert.equal(photoSwipe.listenerCount("pointerDown"), 1);
  assert.equal(photoSwipe.listenerCount("pointerUp"), 1);
  assert.equal(photoSwipe.listenerCount("zoomPanUpdate"), 1);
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
  assert.equal(photoSwipe.listenerCount("pointerDown"), 0);
  assert.equal(photoSwipe.listenerCount("pointerUp"), 0);
  assert.equal(photoSwipe.listenerCount("zoomPanUpdate"), 0);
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

test("pauses scheduling during pointer interaction and resumes with a fresh interval", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const {
    autoplay,
    button,
    photoSwipe,
    progressElement,
  } = openAutoplay({ interval: 1000 });

  autoplay.start();
  context.mock.timers.tick(900);
  photoSwipe.emit("pointerDown", { originalEvent: { pointerId: 1 } });
  photoSwipe.emit("zoomPanUpdate");
  document.frame();
  context.mock.timers.tick(2000);

  assert.equal(photoSwipe.currIndex, 0);
  assert.equal(autoplay.isPlaying(), true);
  assert.equal(button.getAttribute("aria-pressed"), "true");
  assert.equal(progressElement.classList.contains("is-running"), false);

  photoSwipe.emit("pointerUp", { originalEvent: { pointerId: 1 } });
  document.frame();
  context.mock.timers.tick(999);
  assert.equal(photoSwipe.currIndex, 0);

  context.mock.timers.tick(1);
  assert.equal(photoSwipe.currIndex, 1);
  autoplay.stop();
});

test("waits for every touch point to be released before resuming", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe } = openAutoplay({ interval: 1000 });

  autoplay.start();
  photoSwipe.emit("pointerDown", {
    originalEvent: { touches: [{ identifier: 1 }, { identifier: 2 }] },
  });
  photoSwipe.emit("pointerUp", {
    originalEvent: { touches: [{ identifier: 2 }] },
  });
  context.mock.timers.tick(2000);
  assert.equal(photoSwipe.currIndex, 0);

  photoSwipe.emit("pointerUp", { originalEvent: { touches: [] } });
  document.frame();
  context.mock.timers.tick(1000);
  assert.equal(photoSwipe.currIndex, 1);
  autoplay.stop();
});

test("restarts the interval after pan or zoom updates", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe } = openAutoplay({ interval: 1000 });

  autoplay.start();
  context.mock.timers.tick(900);
  photoSwipe.emit("zoomPanUpdate");
  document.frame();
  context.mock.timers.tick(999);
  assert.equal(photoSwipe.currIndex, 0);

  context.mock.timers.tick(1);
  assert.equal(photoSwipe.currIndex, 1);
  autoplay.stop();
});

test("stays paused while the current slide is zoomed", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe, progressElement } = openAutoplay({ interval: 1000 });
  photoSwipe.currSlide = {
    currZoomLevel: 1,
    zoomLevels: { initial: 1 },
  };

  autoplay.start();
  context.mock.timers.tick(900);
  photoSwipe.currSlide.currZoomLevel = 2;
  photoSwipe.emit("zoomPanUpdate");
  document.frame();
  context.mock.timers.tick(2000);

  assert.equal(photoSwipe.currIndex, 0);
  assert.equal(autoplay.isPlaying(), true);
  assert.equal(progressElement.classList.contains("is-running"), false);

  autoplay.start();
  context.mock.timers.tick(2000);
  assert.equal(photoSwipe.currIndex, 0);

  photoSwipe.currSlide.currZoomLevel = 1;
  photoSwipe.emit("zoomPanUpdate");
  document.frame();
  context.mock.timers.tick(999);
  assert.equal(photoSwipe.currIndex, 0);

  context.mock.timers.tick(1);
  assert.equal(photoSwipe.currIndex, 1);
  autoplay.stop();
});

test("can keep scheduling during pointer interaction when disabled", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe } = openAutoplay({
    interval: 1000,
    pauseOnInteraction: false,
  });

  assert.equal(photoSwipe.listenerCount("pointerDown"), 0);
  assert.equal(photoSwipe.listenerCount("pointerUp"), 0);
  assert.equal(photoSwipe.listenerCount("zoomPanUpdate"), 0);

  autoplay.start();
  context.mock.timers.tick(900);
  photoSwipe.emit("pointerDown", { originalEvent: { pointerId: 1 } });
  context.mock.timers.tick(100);
  assert.equal(photoSwipe.currIndex, 1);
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

test("waits through real PhotoSwipe zoomTo ordering and resumes once after zoom out", (context) => {
  const doc = installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe: pswp } = openAutoplay({ interval: 1000 });
  // Use the real zoom lifecycle and motion query; only rendering is simulated.
  const animations = new Animations();
  pswp.animations = animations;
  pswp.dispatch = (name, event) => pswp.emit(name, event);
  pswp.options = {};
  let finish;
  animations.startTransition = (props) => {
    animations.activeAnimations.push({ props });
    finish = () => {
      animations.activeAnimations.length = 0;
      props.onComplete();
    };
  };
  const slide = {
    pswp, currZoomLevel: 1, zoomLevels: { initial: 1, min: 1, max: 4 },
    pan: { x: 0, y: 0 },
    isZoomable: () => true,
    setZoomLevel(level) { this.currZoomLevel = level; },
    calculateZoomToPanOffset: () => 0,
    getCurrentTransform: () => "",
    _setResolution() {},
    applyCurrentZoomPan() { pswp.emit("zoomPanUpdate", { slide: this }); },
  };
  pswp.currSlide = slide;
  autoplay.start();
  context.mock.timers.tick(900);
  Slide.prototype.zoomTo.call(slide, 2, { x: 0, y: 0 }, 333);
  assert.equal(autoplay.timer, undefined);
  doc.frame();
  doc.frame();
  assert.equal(doc.frameCount(), 1);
  context.mock.timers.tick(2000);
  assert.equal(pswp.currIndex, 0);
  finish();
  doc.frame();
  assert.equal(doc.frameCount(), 0); // A stationary zoom does not poll.
  assert.equal(autoplay.timer, undefined);

  Slide.prototype.zoomTo.call(slide, 1, { x: 0, y: 0 }, 333);
  doc.frame();
  context.mock.timers.tick(2000);
  assert.equal(pswp.currIndex, 0); // Target zoom is initial, but motion continues.
  finish();
  doc.frame();
  const timer = autoplay.timer;
  assert.notEqual(timer, undefined);
  context.mock.timers.tick(500);
  doc.emit("visibilitychange"); // Redundant notifications must not restart it.
  assert.equal(autoplay.timer, timer);
  context.mock.timers.tick(499);
  assert.equal(pswp.currIndex, 0);
  context.mock.timers.tick(1);
  assert.equal(pswp.currIndex, 1);
  autoplay.destroy();
});

test("disabled interaction protection permits start while zoomed and zoom return", (context) => {
  const doc = installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe: pswp } = openAutoplay({ interval: 1000, pauseOnInteraction: false });
  pswp.currSlide = { currZoomLevel: 2, zoomLevels: { initial: 1 } };
  pswp.panRunning = true;
  pswp.scrollShifted = true;
  autoplay.start();
  pswp.emit("beforeZoomTo");
  pswp.emit("moveMainScroll");
  pswp.emit("zoomPanUpdate");
  context.mock.timers.tick(1000);
  assert.equal(pswp.currIndex, 1);
  pswp.currSlide.currZoomLevel = 1;
  pswp.emit("zoomPanUpdate");
  context.mock.timers.tick(1000);
  assert.equal(pswp.currIndex, 2);
  assert.equal(doc.frameCount(), 0);
  autoplay.destroy();
});

test("pointer release waits for scroll return and concurrent pan motion", (context) => {
  const doc = installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe: pswp } = openAutoplay({ interval: 1000 });
  pswp.mainScroll = new MainScroll(pswp);
  // Real isShifted query, without constructing rendered slides.
  pswp.mainScroll.x = pswp.mainScroll.getCurrSlideX();
  autoplay.start();
  pswp.emit("pointerDown", { originalEvent: { pointerId: 1 } });
  pswp.emit("pointerUp", { originalEvent: { pointerId: 1 } });
  assert.equal(autoplay.timer, undefined);
  // PhotoSwipe starts the resulting animation after dispatching pointerUp.
  pswp.mainScroll.x += 50;
  pswp.panRunning = true;
  doc.frame();
  context.mock.timers.tick(2000);
  assert.equal(pswp.currIndex, 0);
  pswp.mainScroll.x = pswp.mainScroll.getCurrSlideX();
  doc.frame();
  assert.equal(autoplay.timer, undefined);
  pswp.panRunning = false;
  doc.frame();
  assert.equal(doc.frameCount(), 0);
  context.mock.timers.tick(999);
  assert.equal(pswp.currIndex, 0);
  context.mock.timers.tick(1);
  assert.equal(pswp.currIndex, 1);
  autoplay.destroy();
});

test("visibility, pointer and zoom suspensions must all clear before resuming", (context) => {
  const doc = installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe: pswp } = openAutoplay({ interval: 1000 });
  pswp.currSlide = { currZoomLevel: 2, zoomLevels: { initial: 1 } };
  autoplay.start();
  pswp.emit("pointerDown", { originalEvent: { pointerId: 1 } });
  doc.hidden = true;
  doc.emit("visibilitychange");
  pswp.emit("pointerUp", { originalEvent: { pointerId: 1 } });
  assert.equal(doc.frameCount(), 0);
  doc.hidden = false;
  doc.emit("visibilitychange");
  doc.frame();
  context.mock.timers.tick(2000);
  assert.equal(pswp.currIndex, 0);
  assert.equal(doc.frameCount(), 0);
  pswp.currSlide.currZoomLevel = 1;
  pswp.emit("zoomPanUpdate");
  pswp.emit("zoomPanUpdate");
  assert.equal(doc.frameCount(), 1);
  doc.frame();
  const timer = autoplay.timer;
  doc.frame();
  assert.equal(autoplay.timer, timer);
  context.mock.timers.tick(1000);
  assert.equal(pswp.currIndex, 1);
  autoplay.destroy();
});

for (const action of ["stop", "close", "destroy", "coreDestroy", "hidden", "change"]) {
  test(`cleans the pending settlement frame on ${action}`, (context) => {
    const doc = installDocument(context);
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const { autoplay, photoSwipe: pswp } = openAutoplay({ interval: 1000, countdown: true });
    autoplay.start();
    pswp.emit("beforeZoomTo");
    pswp.panRunning = true;
    doc.frame();
    assert.equal(doc.frameCount(), 1);
    const previousFrame = autoplay.settleFrame;
    if (action === "close") pswp.close();
    else if (action === "coreDestroy") pswp.emit("destroy");
    else if (action === "hidden") {
      doc.hidden = true;
      doc.emit("visibilitychange");
    } else if (action === "change") {
      pswp.panRunning = false;
      pswp.goTo(1);
    } else autoplay[action]();
    assert.notEqual(autoplay.settleFrame, previousFrame);
    assert.equal(doc.frameCount(), 0);
    const index = pswp.currIndex;
    doc.frame();
    context.mock.timers.tick(2000);
    if (action !== "change") assert.equal(pswp.currIndex, index);
    if (action === "hidden") {
      pswp.panRunning = false;
      doc.hidden = false;
      doc.emit("visibilitychange");
      context.mock.timers.tick(999);
      assert.equal(pswp.currIndex, index);
      context.mock.timers.tick(1);
      assert.equal(pswp.currIndex, index + 1);
    }
    autoplay.destroy();
    assert.equal(doc.frameCount(), 0);
  });
}

test("defensively rechecks motion and visibility at the timeout boundary", (context) => {
  const doc = installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe: pswp } = openAutoplay({ interval: 1000 });
  autoplay.start();
  pswp.panRunning = true; // State changed before its notification reaches the plugin.
  context.mock.timers.tick(1000);
  assert.equal(pswp.currIndex, 0);
  pswp.panRunning = false;
  doc.frame();
  doc.hidden = true;
  context.mock.timers.tick(1000);
  assert.equal(pswp.currIndex, 0);
  autoplay.stop();
  doc.hidden = false;
  doc.emit("visibilitychange");
  context.mock.timers.tick(2000);
  assert.equal(pswp.currIndex, 0);
  autoplay.destroy();
});

test("opening completion starts the interval and closing state blocks navigation", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe: pswp } = openAutoplay({ interval: 1000 });
  pswp.opener.isOpen = false;
  autoplay.start();
  context.mock.timers.tick(2000);
  assert.equal(pswp.currIndex, 0);
  pswp.opener.isOpen = true;
  pswp.emit("openingAnimationEnd");
  context.mock.timers.tick(999);
  assert.equal(pswp.currIndex, 0);
  pswp.isDestroying = true;
  context.mock.timers.tick(1);
  assert.equal(pswp.currIndex, 0);
  autoplay.destroy();
});

test("single-slide hiding uses PhotoSwipe's important display rule", (context) => {
  installDocument(context);
  const { autoplay, button } = openAutoplay({}, 1);
  const css = readFileSync(new URL("../node_modules/photoswipe/dist/photoswipe.css", import.meta.url), "utf8");
  assert.match(css, /\.pswp__button\s*\{[^}]*display:\s*block/);
  assert.equal(button.classList.contains("pswp__hidden"), true);
  assert.match(css, /\.pswp__hidden\s*\{\s*display:\s*none\s*!important\s*;/);
  autoplay.destroy();
});

test("preserves copied, writable options before opening and live end behavior", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const options = { interval: 5000 };
  const lightbox = new EventEmitter();
  const autoplay = new PhotoSwipeAutoplay(lightbox, options);
  options.interval = 2000;
  assert.equal(autoplay.options.interval, 5000);

  // Existing 0.1.2 users can configure a public instance before opening it.
  autoplay.options.interval = 1000;
  autoplay.options.autoStart = true;
  autoplay.options.pauseTitle = "Pause slideshow";
  const { photoSwipe, button, progressElement } = openPhotoSwipe(lightbox);
  assert.equal(autoplay.isPlaying(), true);
  assert.equal(button.getAttribute("aria-label"), "Pause slideshow");
  assert.equal(progressElement.style.getPropertyValue("--pswp-autoplay-duration"), "1000ms");
  context.mock.timers.tick(1000);
  assert.equal(photoSwipe.currIndex, 1);

  // Both fields are read at the end of playback, without rebuilding the UI.
  autoplay.options.loop = false;
  autoplay.options.endAction = "close";
  photoSwipe.goTo(2);
  context.mock.timers.tick(1000);
  assert.equal(photoSwipe.closed, true);
  assert.equal(autoplay.isPlaying(), false);
  autoplay.destroy();
});

test("slide change replaces a pending event-turn check without duplicating playback", (context) => {
  const doc = installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe: pswp } = openAutoplay({ interval: 1000 });
  autoplay.start();
  pswp.emit("beforeZoomTo");
  const previousFrame = autoplay.settleFrame;
  pswp.goTo(1);
  assert.notEqual(autoplay.settleFrame, previousFrame);
  assert.equal(doc.frameCount(), 1);
  assert.equal(autoplay.timer, undefined);
  doc.frame();
  assert.equal(doc.frameCount(), 0);
  context.mock.timers.tick(999);
  assert.equal(pswp.currIndex, 1);
  context.mock.timers.tick(1);
  assert.equal(pswp.currIndex, 2);
  autoplay.destroy();
});

test("a new pointer cancels settlement polling until the final release", (context) => {
  const doc = installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const { autoplay, photoSwipe: pswp } = openAutoplay({ interval: 1000 });
  autoplay.start();
  pswp.emit("beforeZoomTo");
  assert.equal(doc.frameCount(), 1);
  pswp.emit("pointerDown", { originalEvent: { pointerId: 1 } });
  assert.equal(doc.frameCount(), 0);
  context.mock.timers.tick(2000);
  assert.equal(pswp.currIndex, 0);
  pswp.emit("pointerUp", { originalEvent: { pointerId: 1 } });
  doc.frame();
  context.mock.timers.tick(1000);
  assert.equal(pswp.currIndex, 1);
  autoplay.destroy();
});

for (const value of [undefined, 0, -1, NaN, Infinity, -Infinity, "2500", null, true, {}, () => 2500]) {
  test(`invalid per-slide interval (${String(value)}) uses the global fallback`, (context) => {
    installDocument(context);
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const { autoplay, photoSwipe } = openAutoplay({ interval: 1000, getInterval: () => value });
    autoplay.start();
    context.mock.timers.tick(999);
    assert.equal(photoSwipe.currIndex, 0);
    context.mock.timers.tick(1);
    assert.equal(photoSwipe.currIndex, 1);
    autoplay.destroy();
  });
}

test("one resolved duration drives navigation, progress and countdown without reevaluation", (context) => {
  const doc = installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  let calls = 0;
  const { autoplay, photoSwipe, button, progressElement } = openAutoplay({
    interval: 5000,
    countdown: true,
    getInterval: (data, index) => {
      calls += 1;
      assert.equal(data, photoSwipe.currSlide.data);
      assert.equal(index, photoSwipe.currSlide.index);
      return data.duration;
    },
  });
  photoSwipe.currSlide.data.duration = 2500;
  autoplay.start();
  assert.equal(calls, 1);
  assert.equal(progressElement.style.getPropertyValue("--pswp-autoplay-duration"), "2500ms");
  assert.equal(button.style.getPropertyValue("--pswp-autoplay-duration"), "2500ms");
  assert.equal(button.getAttribute("data-autoplay-countdown"), "3");
  photoSwipe.currSlide.data.duration = 9000; // Does not alter the current interval.
  autoplay.options.interval = 7000;
  context.mock.timers.tick(500);
  assert.equal(button.getAttribute("data-autoplay-countdown"), "2");
  doc.emit("visibilitychange");
  context.mock.timers.tick(1000);
  assert.equal(button.getAttribute("data-autoplay-countdown"), "1");
  assert.equal(calls, 1);
  context.mock.timers.tick(999);
  assert.equal(photoSwipe.currIndex, 0);
  context.mock.timers.tick(1);
  assert.equal(photoSwipe.currIndex, 1);
  assert.equal(calls, 2);
  assert.equal(progressElement.style.getPropertyValue("--pswp-autoplay-duration"), "7000ms");
  assert.equal(button.style.getPropertyValue("--pswp-autoplay-duration"), "7000ms");
  autoplay.destroy();
});

test("automatic navigation and looping resolve each slide anew", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const visits = [];
  const intervals = [1000, 2000, 3000];
  const { autoplay, photoSwipe } = openAutoplay({
    getInterval: (_, index) => { visits.push(index); return intervals[index]; },
  });
  autoplay.start();
  for (const [index, duration] of intervals.entries()) {
    context.mock.timers.tick(duration - 1);
    assert.equal(photoSwipe.currIndex, index);
    context.mock.timers.tick(1);
    assert.equal(photoSwipe.currIndex, (index + 1) % 3);
  }
  assert.deepEqual(visits, [0, 1, 2, 0]);
  intervals[0] = 4000;
  autoplay.start(); // Explicit restart also resolves again.
  context.mock.timers.tick(3999);
  assert.equal(photoSwipe.currIndex, 0);
  context.mock.timers.tick(1);
  assert.equal(photoSwipe.currIndex, 1);
  assert.deepEqual(visits, [0, 1, 2, 0, 0, 1]);
  autoplay.destroy();
});

test("manual navigation replaces the old timeout with the new slide interval", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const visits = [];
  const { autoplay, photoSwipe } = openAutoplay({
    getInterval: (_, index) => { visits.push(index); return index === 1 ? 2000 : 1000; },
  });
  autoplay.start();
  context.mock.timers.tick(900);
  photoSwipe.goTo(1);
  context.mock.timers.tick(1999);
  assert.equal(photoSwipe.currIndex, 1);
  assert.deepEqual(visits, [0, 1]);
  context.mock.timers.tick(1);
  assert.equal(photoSwipe.currIndex, 2);
  assert.deepEqual(visits, [0, 1, 2]);
  autoplay.destroy();
});

for (const reason of ["interaction", "visibility"]) {
  test(`${reason} suspension resolves a fresh interval only on actual resume`, (context) => {
    const doc = installDocument(context);
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const visits = [];
    let duration = 1000;
    const { autoplay, photoSwipe } = openAutoplay({
      getInterval: (_, index) => { visits.push(index); return duration; },
    });
    autoplay.start();
    context.mock.timers.tick(900);
    if (reason === "visibility") {
      doc.hidden = true;
      doc.emit("visibilitychange");
    } else {
      photoSwipe.emit("pointerDown", { originalEvent: { pointerId: 1 } });
      photoSwipe.emit("pointerUp", { originalEvent: { pointerId: 1 } });
      photoSwipe.panRunning = true;
    }
    doc.frame();
    doc.frame();
    context.mock.timers.tick(5000);
    assert.deepEqual(visits, [0]);
    duration = 2000;
    if (reason === "visibility") {
      doc.hidden = false;
      doc.emit("visibilitychange");
    } else {
      photoSwipe.panRunning = false;
      doc.frame();
    }
    assert.deepEqual(visits, [0, 0]);
    context.mock.timers.tick(1999);
    assert.equal(photoSwipe.currIndex, 0);
    context.mock.timers.tick(1);
    assert.equal(photoSwipe.currIndex, 1);
    autoplay.destroy();
  });
}

test("slide changes while suspended do not resolve intervals for skipped slides", (context) => {
  const doc = installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const visits = [];
  const { autoplay, photoSwipe } = openAutoplay({
    getInterval: (_, index) => { visits.push(index); return 1000; },
  });
  autoplay.start();
  doc.hidden = true;
  doc.emit("visibilitychange");
  photoSwipe.goTo(1);
  photoSwipe.goTo(2);
  assert.deepEqual(visits, [0]);
  doc.hidden = false;
  doc.emit("visibilitychange");
  assert.deepEqual(visits, [0, 2]);
  context.mock.timers.tick(1000);
  assert.equal(photoSwipe.currIndex, 0);
  autoplay.destroy();
});

for (const endAction of ["stop", "rewind", "close"]) {
  test(`${endAction} waits for the last slide's own interval`, (context) => {
    installDocument(context);
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const { autoplay, photoSwipe } = openAutoplay({
      loop: false, endAction, interval: 1000,
      getInterval: (_, index) => index === 2 ? 3000 : undefined,
    });
    autoplay.start();
    context.mock.timers.tick(1000);
    context.mock.timers.tick(1000);
    context.mock.timers.tick(2999);
    assert.equal(photoSwipe.currIndex, 2);
    assert.equal(autoplay.isPlaying(), true);
    assert.equal(photoSwipe.closed, false);
    context.mock.timers.tick(1);
    assert.equal(autoplay.isPlaying(), false);
    assert.equal(photoSwipe.currIndex, endAction === "rewind" ? 0 : 2);
    assert.equal(photoSwipe.closed, endAction === "close");
    autoplay.destroy();
  });
}

test("resolver exceptions propagate before creating timers or indicators", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const failure = new Error("Resolver failed");
  const { autoplay, photoSwipe, progressElement, button } = openAutoplay({
    countdown: true,
    getInterval: () => { throw failure; },
  });
  assert.throws(() => autoplay.start(), (error) => error === failure);
  context.mock.timers.tick(10000);
  assert.equal(photoSwipe.currIndex, 0);
  assert.equal(progressElement.classList.contains("is-running"), false);
  assert.equal(button.classList.contains("is-counting"), false);
  autoplay.destroy();
});

test("autoStart waits for opening and current slide data before resolving", (context) => {
  installDocument(context);
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const lightbox = new EventEmitter();
  const visits = [];
  const autoplay = new PhotoSwipeAutoplay(lightbox, {
    autoStart: true,
    getInterval: (data, index) => { visits.push([data, index]); return 1000; },
  });
  lightbox.on("uiRegister", () => {
    lightbox.pswp.opener.isOpen = false;
    lightbox.pswp.currSlide = undefined;
  });
  const { photoSwipe } = openPhotoSwipe(lightbox);
  assert.deepEqual(visits, []);
  photoSwipe.opener.isOpen = true;
  photoSwipe.emit("openingAnimationEnd");
  assert.deepEqual(visits, []);
  photoSwipe.goTo(0);
  assert.deepEqual(visits, [[photoSwipe.currSlide.data, 0]]);
  context.mock.timers.tick(1000);
  assert.equal(photoSwipe.currIndex, 1);
  autoplay.destroy();
});

test("single-slide galleries never call the interval resolver", (context) => {
  installDocument(context);
  let calls = 0;
  const { autoplay } = openAutoplay({
    autoStart: true, getInterval: () => { calls += 1; return 1000; },
  }, 1);
  autoplay.start();
  assert.equal(calls, 0);
  autoplay.destroy();
});
