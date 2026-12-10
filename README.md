# PhotoSwipe Autoplay

Accessible, dependency-free autoplay controls for PhotoSwipe v5 galleries.

The plugin registers a play/pause button in the native PhotoSwipe toolbar. Each lightbox instance owns its timer and state, so multiple galleries on the same page remain isolated.

## Installation

```bash
npm install @johnnyxlemonade/photoswipe-autoplay photoswipe
```

Import the plugin JavaScript and its small state-only stylesheet:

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

## Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `interval` | `number` | `5000` | Delay between slides in milliseconds. Must be positive. |
| `autoStart` | `boolean` | `false` | Starts playback when the lightbox opens. |
| `loop` | `boolean` | `true` | Returns to the first slide after the final slide. |
| `endAction` | `"stop" \| "rewind" \| "close"` | `"stop"` | Action after the final slide when `loop` is disabled. |
| `progressBar` | `boolean` | `true` | Shows the current interval as a progress bar at the bottom of PhotoSwipe. |
| `countdown` | `boolean` | `false` | Shows a circular progress indicator and remaining seconds in the autoplay button. |
| `buttonOrder` | `number` | `15` | Position in the native PhotoSwipe toolbar. |
| `playTitle` | `string` | `"Start autoplay"` | Button title and accessible label while stopped. |
| `pauseTitle` | `string` | `"Pause autoplay"` | Button title and accessible label while playing. |

`endAction` is used only when `loop` is `false`. `rewind` stops on the first slide, while `close` closes the PhotoSwipe instance after the final interval.

Automatic playback that closes the lightbox after the final slide can be configured by combining existing options:

```js
const autoplay = new PhotoSwipeAutoplay(lightbox, {
  autoStart: true,
  countdown: true,
  progressBar: false,
  loop: false,
  endAction: "close",
});
```

The autoplay timer is cleared while the document is hidden and resumes with a fresh interval when the document becomes visible. Closing the lightbox always stops playback.

On hover or keyboard focus, the countdown number is replaced by the pause icon. Touch devices keep the pause icon visible. The countdown is visual only, so changing seconds are not announced by assistive technology.

The progress indicators can be themed without replacing the plugin stylesheet:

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

## Public methods

```js
autoplay.start();
autoplay.stop();
autoplay.toggle();
autoplay.isPlaying();
autoplay.destroy();
```

Call `destroy()` when the plugin is disposed independently from its lightbox,
for example when unmounting a gallery in a single-page application. It clears
pending timers, removes the plugin UI and detaches all plugin-owned listeners.
The method is safe to call more than once.

The plugin emits `start` and `stop` when playback changes:

```js
autoplay.on("start", (autoplay) => {
  console.log(autoplay.isPlaying());
});
```

## Development

```bash
  npm install
  npm run dev
  npm test
  npm run build
  npm run build:demo
```

From the shared DDEV project, the demo can be started at `https://development-js.ddev.site:5173`:

```bash
cd /home/honza/ddev/development-js
ddev start
ddev autoplay
```

The package build produces minified ESM and UMD files in `dist/`. The demo build
produces a static GitHub Pages site in `demo-dist/` with the repository base path
`/photoswipe-autoplay/`. The package source itself is already a native ES module
and can be consumed without a build step.

## License

MIT
