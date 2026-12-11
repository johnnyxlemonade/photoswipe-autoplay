# PhotoSwipe Autoplay

[![npm version](https://img.shields.io/npm/v/@johnnyxlemonade/photoswipe-autoplay?style=flat-square)](https://www.npmjs.com/package/@johnnyxlemonade/photoswipe-autoplay)
[![CI](https://img.shields.io/github/actions/workflow/status/johnnyxlemonade/photoswipe-autoplay/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/johnnyxlemonade/photoswipe-autoplay/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/@johnnyxlemonade/photoswipe-autoplay?style=flat-square)](LICENSE)
[![live demo](https://img.shields.io/badge/demo-GitHub%20Pages-181717?style=flat-square&logo=github)](https://johnnyxlemonade.github.io/photoswipe-autoplay/)

Accessible, dependency-free autoplay controls for PhotoSwipe v5 galleries.

The plugin adds a play/pause button to the native PhotoSwipe toolbar, with optional progress and countdown indicators. Each lightbox instance owns its own playback state and timers, so multiple galleries on the same page remain isolated.

## Installation

```bash
npm install @johnnyxlemonade/photoswipe-autoplay photoswipe
```

Import PhotoSwipe, the plugin and its stylesheet:

```js
import PhotoSwipeLightbox from "photoswipe/lightbox";
import PhotoSwipeAutoplay from "@johnnyxlemonade/photoswipe-autoplay";

import "photoswipe/style.css";
import "@johnnyxlemonade/photoswipe-autoplay/photoswipe-autoplay.css";

const lightbox = new PhotoSwipeLightbox({
  gallery: "#gallery",
  children: "a",
  pswpModule: () => import("photoswipe"),
});

const autoplay = new PhotoSwipeAutoplay(lightbox, {
  interval: 5000,
  playTitle: "Start autoplay",
  pauseTitle: "Pause autoplay",
});

lightbox.init();
```

Register the plugin before calling `lightbox.init()`.

Options are copied when the plugin is constructed. Option fields remain writable for compatibility, but changing them at runtime does not automatically rebuild the UI or restart an active interval. Configure UI-related options before opening the gallery.

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `interval` | `number` | `5000` | Global delay and fallback in milliseconds. Must be positive. |
| `getInterval` | `(itemData: SlideData, index: number) => number \| undefined` | `undefined` | Optional synchronous resolver for the current slide interval. |
| `autoStart` | `boolean` | `false` | Starts playback when the lightbox opens. |
| `loop` | `boolean` | `true` | Continues from the first slide after the final slide. |
| `endAction` | `"stop" \| "rewind" \| "close"` | `"stop"` | Action after the final slide when `loop` is disabled. |
| `progressBar` | `boolean` | `true` | Shows interval progress at the bottom of PhotoSwipe. |
| `countdown` | `boolean` | `false` | Shows a circular progress indicator and remaining seconds inside the autoplay button. |
| `pauseOnInteraction` | `boolean` | `true` | Suspends scheduling during pointer gestures, motion and zoom. |
| `buttonOrder` | `number` | `15` | Position of the autoplay button in the PhotoSwipe toolbar. |
| `playTitle` | `string` | `"Start autoplay"` | Button title and accessible label while autoplay is stopped. |
| `pauseTitle` | `string` | `"Pause autoplay"` | Button title and accessible label while autoplay is enabled. |

`endAction` applies only when `loop` is `false`. The final slide always receives a full interval, including after manual navigation.

- `stop` stops autoplay on the final slide.
- `rewind` returns to the first slide and stops.
- `close` closes PhotoSwipe after the final interval.

Autoplay `loop: false` does not change PhotoSwipe's own manual looping behavior. Configure PhotoSwipe's `loop` option separately if needed.

### Automatic slideshow

For a slideshow that starts automatically and closes when it reaches the end:

```js
const autoplay = new PhotoSwipeAutoplay(lightbox, {
  autoStart: true,
  countdown: true,
  progressBar: false,
  loop: false,
  endAction: "close",
});
```

## Per-slide intervals

Use `getInterval` to select a duration from the current PhotoSwipe slide data and index:

```js
const autoplay = new PhotoSwipeAutoplay(lightbox, {
  interval: 5000,
  getInterval: (itemData) => itemData.autoplayInterval,
});
```

Here `autoplayInterval` is application-defined metadata, for example on an item in a PhotoSwipe `dataSource` array. The plugin does not automatically read custom item properties or HTML attributes.

The resolver must return a finite positive number in milliseconds. `undefined`, zero, negative or non-finite numbers, and non-number runtime values fall back to the global `interval`. Strings are not converted. Exceptions thrown by the resolver propagate instead of silently falling back. Keep the resolver synchronous and free of navigation or playback side effects.

The resolver runs once when a new full interval actually starts, including after:

- manual or automatic navigation,
- looping,
- an explicit `start()`,
- recovery from interaction suspension,
- recovery from document visibility suspension.

It is not reevaluated on countdown ticks or each animation frame, nor for slides skipped while scheduling is suspended.

The resolved duration remains fixed for the lifetime of that interval and is shared by the timeout, progress bar and countdown.

### HTML metadata example

For an HTML gallery, you can map your own `data-pswp-autoplay-interval` attribute into PhotoSwipe item data using the public `domItemData` filter:

```js
lightbox.addFilter("domItemData", (itemData, _element, linkEl) => {
  const value = linkEl?.dataset.pswpAutoplayInterval;
  itemData.autoplayInterval = value === undefined ? undefined : Number(value);
  return itemData;
});
```

Then resolve it through the plugin:

```js
const autoplay = new PhotoSwipeAutoplay(lightbox, {
  interval: 5000,
  getInterval: (itemData) => itemData.autoplayInterval,
});
```

The `data-*` attribute is application-level metadata, not a built-in PhotoSwipe Autoplay API.

## Interaction behavior

Autoplay separates the user's playback intent from whether the next slide can currently be scheduled.

`isPlaying()` returns `true` while autoplay is enabled, even if its timer is temporarily suspended. The pause button remains available during suspension so autoplay can still be stopped explicitly.

- **Interaction protection:** With `pauseOnInteraction: true`, pointer gestures, animated zoom, slide motion and a slide enlarged above its initial zoom level suspend scheduling. Releasing the last pointer does not immediately resume playback; the plugin waits for PhotoSwipe to settle.
- **Overlapping suspensions:** Pointer, motion, zoom, opening/closing and document visibility are tracked independently. Clearing one reason does not resume playback while another remains.
- **Fresh intervals:** Once the last suspension ends, one new full interval starts. Elapsed time is not preserved. Repeated `start()` calls and manual slide changes also restart the interval.
- **Interaction opt-out:** With `pauseOnInteraction: false`, pointer, motion and zoom do not suspend autoplay. Opening/closing and document visibility still apply.
- **Tab visibility:** Hiding the document clears timers, progress indicators and pending animation-frame checks. Returning to the document reassesses the current state before scheduling again. Explicitly stopped playback remains stopped.
- **Instance isolation:** Each lightbox instance owns its timer, controls and state. PhotoSwipe Lightbox itself permits only one open modal at a time.
- **Lifecycle cleanup:** Closing stops playback. `destroy()` also removes plugin UI and listeners. Each new opening respects `autoStart`. Single-slide galleries do not start autoplay and hide the button.

PhotoSwipe does not expose a single completion event for all pan and slide motion. After relevant interaction events, the plugin checks `animations.isPanRunning()` and `mainScroll.isShifted()` on animation frames until motion settles.

These typed core methods were verified against PhotoSwipe 5.3.0 and 5.4.4. They are a closer integration with PhotoSwipe core than the documented event hooks, but the plugin does not modify their internal state. Pending checks are cancelled on stop, close, destroy and document hiding. Slide changes cancel the previous check and reassess the new state.

## Accessibility and styling

On hover or keyboard focus, the countdown number is replaced by the pause icon. Touch devices keep the pause icon visible.

The changing countdown value is visual only and is not announced continuously by assistive technology.

The progress indicators can be customized with CSS variables without replacing the plugin stylesheet:

```css
.pswp__button--autoplay {
  --pswp-autoplay-countdown-color: #ffffff;
  --pswp-autoplay-countdown-track: rgb(255 255 255 / 25%);
}

.pswp__autoplay-progress {
  --pswp-autoplay-progress-color: #ffffff;
  --pswp-autoplay-progress-track: rgb(255 255 255 / 20%);
  --pswp-autoplay-progress-height: 0.1875rem;
}
```

## Public API

```js
autoplay.start();
autoplay.stop();
autoplay.toggle();
autoplay.isPlaying();
autoplay.destroy();
```

`destroy()` disposes the plugin independently from the PhotoSwipe lightbox. It clears pending timers, removes plugin UI and detaches all plugin-owned listeners. The method is safe to call more than once and is useful when unmounting galleries in single-page applications.

The plugin emits `start` and `stop` when playback is enabled or explicitly stopped, including close and end actions. Temporary suspension does not emit these events. Disposal via `destroy()` does not emit `stop`.

```js
autoplay.on("start", (autoplay) => {
  console.log(autoplay.isPlaying());
});

autoplay.on("stop", (autoplay) => {
  console.log(autoplay.isPlaying());
});
```

## Testing and reliability

- **100% core source coverage:** The Node test suite measures line, branch and function coverage of `photoswipe-autoplay.esm.js`. Regression tests exercise scheduling, selected real PhotoSwipe core methods and cleanup with controlled time and rendering. This is not a guarantee of every browser, device or assistive-technology interaction.
- **No runtime dependencies:** The package uses native browser APIs and PhotoSwipe v5 hooks, with PhotoSwipe declared as a peer dependency.
- **TypeScript ready:** Full public type definitions are included in `photoswipe-autoplay.d.ts`.

## Development

Install dependencies and start the development environment:

```bash
npm install
npm run dev
```

Run the complete test and build check before submitting changes:

```bash
npm run check
npm run test:coverage
```

## License

MIT
