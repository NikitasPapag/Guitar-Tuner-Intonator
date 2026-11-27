# BOSS TU-3 Guitar Tuner & Intonation Tool

A browser-based chromatic guitar tuner and 12th-fret intonation workbench styled after the BOSS TU-3 stompbox. Written in vanilla ES modules with the Web Audio API—no build pipeline or package install required.

<!-- Replace with a screenshot once uploaded -->
<!-- ![BOSS TU-3 Guitar Tuner](./docs/screenshot.png) -->

## Features

- **Chromatic & Preset Tunings:** Standard, Drop D, Half-Step Down (Eb), Full-Step Down (D), Open G, Open D, DADGAD, and full Chromatic mode.
- **Auto or Per-String Lock:** Detects strings automatically or locks onto a single string (`6E`–`1E`) to narrow the pitch search window.
- **12th-Fret Intonation Mode:** Measures the open string against the 12th fret, computes the cent offset (`Δ`), and indicates whether to move the bridge saddle forward or back. Tap either slot to re-measure individually without resetting the other reading.
- **Input Controls:** Select any system microphone or USB audio interface, adjust the software pre-amp gain (`1x`–`15x`), and monitor live input level.
- **Installable Offline PWA:** Caches assets via a service worker and holds a Screen Wake Lock while the pedal is active.

## How the Signal Chain Works

1. **Input Conditioning (`src/dsp/audioEngine.js`):** Routes the mic stream through a `42 Hz` high-pass filter (`Q = 0.5`) to remove room rumble without affecting low E2 (`82.4 Hz`) or Drop D2 (`73.4 Hz`), a configurable software gain node, and a low-pass filter (`900 Hz` in Tune mode, `1500 Hz` in Intonate mode) into an `8192`-sample analyser.
2. **Pitch Detection (`src/dsp/yin.js`):** Runs YIN (Cumulative Mean Normalized Difference Function) over a `4096`-sample window with a sub-harmonic check for low strings (`< 125 Hz`) and parabolic interpolation on the raw difference function `d[tau]` to avoid upward pitch bias at large lags.
3. **Stabilization (`src/dsp/pitchMatcher.js`):** Applies a 7-frame rolling median filter, EMA smoothing, and a `±68c` Schmitt-trigger hysteresis lock requiring 5 consecutive frames before switching notes.
4. **Intonation Locking (`src/dsp/intonation.js`):** Waits `220 ms` past the initial pluck transient, collects settled sustain frames (`< 1.8c` frame-to-frame drift), and locks onto the interquartile trimmed mean for repeatable `0.1c` readings.

## Running Locally

Because browsers only expose microphone access (`getUserMedia`) and ES modules over HTTP(S) or `localhost`, serve the folder with any static server rather than opening `index.html` directly from disk:

```bash
git clone [https://github.com/](https://github.com/)<your-username>/<your-repo>.git
cd <your-repo>

# Node.js
npx serve .

# or Python 3
python3 -m http.server 8000