# Changelog

## [0.1.3] - 2026-12-11

### Added

- Added `getInterval(itemData, index)` for synchronous per-slide autoplay intervals.
- Added `pauseOnInteraction` to suspend autoplay during zoom, pan, gestures and PhotoSwipe motion.

### Changed

- Synchronized resolved per-slide intervals with the autoplay timer, progress bar and countdown.
- Improved scheduling around zoom state, pointer gestures, motion settling and document visibility.
- Kept autoplay suspended while a slide is enlarged and resumed it with a fresh interval after PhotoSwipe settles.
- Hid the autoplay button consistently for single-slide galleries.
- Preserved writable public options for compatibility with existing integrations.
- Updated the README and demo with per-slide interval examples using 3, 5, 7 and 10 seconds.

### Testing

- Expanded the suite to 64 tests with 100% core line, branch and function coverage.
- Verified compatibility with PhotoSwipe 5.3.0 and 5.4.4.

[0.1.3]: https://github.com/johnnyxlemonade/photoswipe-autoplay/compare/v0.1.2...v0.1.3
