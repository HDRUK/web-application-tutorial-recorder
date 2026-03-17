# Tutorial Recorder

A local desktop tool for recording browser interactions and exporting them as narrated MP4 tutorial videos. Built with Playwright, React, and Express.

---

## How it works

1. **Record** — a Playwright-controlled Chromium window opens at your chosen URL. Every click, form input, navigation, scroll, and keypress is captured as a timestamped step.
2. **Narrate** — as each step lands in the sidebar, type an optional narration string. These appear as a styled overlay banner at the bottom of the screen during playback.
3. **Save** — export the journey as a portable `.json` script you can load, edit, and re-run at any time.
4. **Replay** — Playwright replays the script in a fresh browser window, injecting narrations as each step executes, and records the entire session as video.
5. **Export** — the recording is automatically converted to an `.mp4` and downloaded to your machine.

---

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) v18 or later
- macOS or Windows

### Install

```bash
git clone <repo-url>
cd tutorial-recorder
npm install
```

`npm install` automatically downloads the Playwright Chromium browser.

### Run

```bash
npm run dev    # build + start (first run, or after editing source)
npm start      # start only (if already built)
```

The app opens automatically in your default browser at `http://localhost:3535`.

---

## Usage

### Recording a journey

1. Paste a URL into the address bar and press **● Record** (or hit Enter).
2. A browser window opens — interact with the site as you normally would.
3. Each action appears in the sidebar. Type a narration for each step while you browse, or fill them in afterwards.
4. Press **■ Stop** when done.

### Saving and loading scripts

- **↓ Save** — downloads the journey as a `.json` file you can version-control or share.
- **↑ Load** — opens a file picker to restore any previously saved script. Steps and narrations are preserved.

### Replaying and exporting

- **▶ Replay** — Playwright replays the script and records the session. A visible browser window shows the narration overlay at the bottom of the screen as each step runs.
- Once complete, **↓ Download MP4** appears. Click it to save the finished tutorial video.

### Overlay style

Click **⚙ Style** in the top-right corner to customise the narration banner: background colour, opacity, text colour, font size, and font family. Changes are saved with the script.

---

## Encryption

Form inputs whose `type` is `password`, `email`, `tel`, or `hidden` are **automatically encrypted** before being written to the `.json` script file. Playback decrypts them transparently — the plaintext value is never written to disk.

The encryption key is generated on first use and stored at:

```
~/.tutorial-recorder-key
```

> **Keep this file safe.** Without it, encrypted steps in saved scripts cannot be replayed. Back it up alongside your scripts if you plan to use them on another machine.

---

## Project structure

```
tutorial-recorder/
├── server.js                  # Express + Socket.io server, API routes
├── recorder/
│   ├── index.js               # Playwright recorder — launches browser, wires up events
│   └── inject.js              # Content script injected into every page
├── player/
│   └── index.js               # Playwright player — replays script, records video
├── exporter/
│   └── index.js               # ffmpeg wrapper — converts .webm → .mp4
├── crypto-util.js             # AES-256-CBC encryption for sensitive step values
├── src/
│   ├── App.jsx                # Root React component, application state
│   ├── api.js                 # fetch + Socket.io client transport layer
│   ├── components/
│   │   ├── Controls.jsx       # URL input, record/stop/replay/export buttons
│   │   ├── StepList.jsx       # Scrollable list of recorded steps
│   │   ├── StepItem.jsx       # Single step with narration input
│   │   ├── OverlaySettings.jsx# Narration banner style editor
│   │   └── StatusBar.jsx      # Mode indicator and status messages
│   └── styles.css
└── dist/                      # Compiled renderer bundle (generated)
```

---

## Limitations

- **File uploads** — steps that involve a file-chooser (`<input type="file">`) are recorded but cannot be replayed automatically, as the original files are not available. They are skipped during playback.
- **Cross-origin iframes** — events inside third-party iframes may not be captured depending on the site's CSP.
- **Selector fragility** — playback uses CSS selectors with XPath and coordinate fallbacks. Heavily dynamic or randomly-generated class names may require the script to be re-recorded if the site changes.

---

## Tech stack

| Layer | Technology |
|---|---|
| UI | React 18, Socket.io client |
| Server | Express 4, Socket.io |
| Browser automation | Playwright (Chromium) |
| Video encoding | ffmpeg-static, fluent-ffmpeg |
| Encryption | Node.js `crypto` (AES-256-CBC) |
| Bundler | Webpack 5, Babel |
