# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

### Changed

### Fixed

## [2.0.0] - 2026-12-06

### Added

- `audiora/ai` entry with `withMultimodal`, `analyze`, and `registerProvider`.
- `new Audiora({ mode: "multimodal", providers })`, equivalent to `withMultimodal`.
- Tasks `description`, `color-analysis`, `sound-mapping`, `text-mapping`, `audio-intelligence`, `soundscape`, `semantic`, and `narration`.
- Shortcuts `describe`, `soundify`, `interpret`, `narrate`, and `explore`.
- `play(soundscape)` and `playSoundscape` to sanitize a `PresetData`, apply it, and start the existing scanner. `play()` with no arguments is unchanged.
- Speech adapters may return text or audio bytes. Bytes play on the existing `AudioContext` and stay out of `toBlob`.
- `speak` via `speechSynthesis`, without a second `AudioContext`.
- Optional `providers` for vision, speech, and embeddings (`gemini`, `openai`, `anthropic`, `ollama`) implemented with `fetch`.
- `sanitizePatch`, which drops unknown keys and clamps values to the ranges the synthesizer already uses.
- Local color summary, audio features (`peak`, `rms`, `zeroCrossingRate`, `spectralCentroid`), mood tags, and a deterministic feature embedding when no provider is configured.
- Optional `onText` callback for provider text that arrives as a stream.
- `providers.browserAccess`. Built-in providers run from the browser only when it is `true`.
- Image URL fetches omit credentials, do not follow redirects, and accept only an image response within 5 MB and 10 seconds.
- Provider reads share that same size cap and deadline. The response body is not copied into the thrown error.
- `OLLAMA_HOST` must be an `https` origin, or `http` on localhost. The default remains `http://127.0.0.1:11434`.
- The Anthropic browser header is sent only when `browserAccess` is set and `window` exists.

### Changed

- Package exports gain an `./ai` subpath. The main entry does not reexport `withMultimodal`.
- `Audiora` accepts optional `mode` and `providers`. Multimodal calls load `src/ai/attach.ts` on first use.
- Speech bytes connect to the instrument master gain. `stop()` ends that source even when the scanner is idle.
- `registerProvider` keeps an existing name unless `{ replace: true }` is passed. `"browser"` and `"local"` stay package paths.

## [1.1.0] - 2026-09-09

### Added

- Lifecycle event hooks on the `Audiora` class (`start`, `stop`, `imageload`, `error`) through the `EventTarget` pattern.
- TypeScript types for all event detail payloads (`AudioraStartEvent`, `AudioraStopEvent`, etc.).

### Changed

- Build system migrated from `tsc` to `tsup` (ESM + CJS, minification, declaration emit, source maps, and tree shaking).
- Updated `package.json` exports to follow modern Node.js resolution patterns.
- Added `sideEffects: false` for better tree shaking support.

## [1.0.1] - 2026-07-27

### Fixed

- Reject image loading when `naturalWidth` is 0 in `waitForImage`, instead of hanging indefinitely.
- Apply reverb buffer updates after tween completes when `reverb_time` changes.

### Changed

- Updated homepage URL in `package.json`.
- Updated README and API documentation.

## [1.0.0] - 2026-07-15

### Added

- Initial public release of `audiora`.
- Picture-driven synthesis instrument with live playback and offline WAV render.
- Built-in presets: `Haze`, `Leap`, `Pulse`, `Bite`, `Spark`, `Raw`.
- Scan modes: `linear`, `vertical`, `zigzag`, `drift`, `spiral`.
- Timing modes: `expressive`, `stable`.
- Custom oscillator identities: `pulse`, `organ`, `bell` (plus native Web Audio types).
- UI helpers: `FORMAT`, `RANGE_KEYS`, `SELECT_KEYS`, `DEFAULT_PRESET`.
- API reference in `docs/API.md`.

[2.0.0]: https://github.com/whosramoss/audiora/releases/tag/v2.0.0
[1.1.0]: https://github.com/whosramoss/audiora/releases/tag/v1.1.0
[1.0.1]: https://github.com/whosramoss/audiora/releases/tag/v1.0.1
[1.0.0]: https://github.com/whosramoss/audiora/releases/tag/v1.0.0