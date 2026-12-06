<div align="center">

# Enn

**A fast, local-first music player for Windows, with a real-time audio engine written in Rust.**

No accounts, no subscriptions, no telemetry. Your music, played well.

[![CI](https://github.com/SaintChoppa/enn/actions/workflows/ci.yml/badge.svg)](https://github.com/SaintChoppa/enn/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/SaintChoppa/enn?include_prereleases&label=release&color=1fb6c9)](https://github.com/SaintChoppa/enn/releases)
[![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D6?logo=windows&logoColor=white)](#install)
[![Rust](https://img.shields.io/badge/engine-Rust-b7410e?logo=rust&logoColor=white)](src-tauri/src)
[![Tauri](https://img.shields.io/badge/shell-Tauri%202-24c8db?logo=tauri&logoColor=white)](https://tauri.app)
[![License: MIT](https://img.shields.io/badge/license-MIT-3da639)](LICENSE)

[**Download**](https://github.com/SaintChoppa/enn/releases) · [Features](#features) · [Privacy](#privacy) · [Build from source](#build-from-source) · [Report a bug](https://github.com/SaintChoppa/enn/issues/new?template=bug_report.md)

<br>

<img src="docs/screenshots/simple.png" alt="Enn in Simple mode, playing a song with its official video in the background" width="100%">

</div>

<br>

## Why Enn

Streaming apps are heavy and phone home. Audiophile players make you read a manual first. Enn sits in between: you add a folder, click a song, and it plays — through a 32-bit float engine with bit-perfect output, loudness normalization and a proper EQ when you want them.

- ⚡ **Light.** A real-time engine in Rust, a framework-free UI, no background services. About 4 % of a 12-thread CPU and 20 MB for the engine process during an 8-hour session.
- 🎧 **Serious audio.** 32-bit float pipeline, polyphase resampler, 10-band + parametric EQ, ReplayGain 2.0, WASAPI exclusive output at the file's native rate.
- 🔒 **Yours.** Everything is decoded, mixed and stored on your PC. The few things that touch the network are listed [below](#privacy) and can be turned off.
- 🎬 **Beautiful when you want it.** The song's official video behind the music, colors taken from the cover, a beat-synced edge glow — or none of it.

## Features

<table>
<tr>
<td width="50%" valign="top">

### Two faces, one player

**Simple** is a calm now-playing screen: the cover, the background video and the essentials. When you stop moving the mouse, the controls get out of the way.

**Studio** puts the library, a 10-band + 4-band parametric EQ, the mixer and live format telemetry side by side.

</td>
<td width="50%">

<img src="docs/screenshots/studio.png" alt="Enn in Studio mode with the equalizer, mixer and library">

</td>
</tr>
<tr>
<td width="50%">

<img src="docs/screenshots/download.png" alt="Searching YouTube Music from Enn's download panel">

</td>
<td width="50%" valign="top">

### Find it, hear it, keep it

Search YouTube Music without leaving Enn, **listen to 10 seconds before downloading**, and save single songs or whole albums as M4A, MP3 or FLAC. Parallel workers, automatic retries and clear errors, and nothing half-written ever lands in your music folder. Or paste a link from any site yt-dlp supports.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### Make it yours

Colors that follow the song's cover, a background video, a living cover or a visualizer, an edge flash on the beat, and how much motion you like. Video quality goes up to 1080p, is downloaded once, capped at 2 GB and never fetched on metered connections.

</td>
<td width="50%">

<img src="docs/screenshots/personalize.png" alt="Enn's Personalize panel with color, style and background options">

</td>
</tr>
</table>

### Everything else

| Area | What you get |
|---|---|
| 📚 **Library** | Recursive folder scan, tag reading and editing, smart search (`artist:`, `album:`, `format:`, `favorite:`), favorites, and sortable collections for artists, albums, real genres, years and listening activity |
| 📻 **Radio & recommendations** | A radio that follows the thread of what's playing using your own library, plus "you might like" picks. Genres and tempo come from Deezer, iTunes and YouTube Music (optional) |
| 🎚️ **Loudness** | ReplayGain 2.0 (EBU R128, K-weighting, double gating) analyzed in the background and applied per track; crossfade between songs |
| 🎵 **Formats** | MP3, FLAC, WAV, AIFF, OGG/Vorbis, M4A (AAC/ALAC) and CAF, via [Symphonia](https://github.com/pdeljanov/Symphonia) |
| 🪟 **Windows integration** | Media keys and the Windows media overlay (SMTC), global hotkeys (<kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>P</kbd> / <kbd>←</kbd> / <kbd>→</kbd> / <kbd>S</kbd> / <kbd>M</kbd>), tray icon, output device picker, mini mode, start with Windows, portable mode |
| 📶 **Offline-friendly** | Clear notices when the network drops, and it recovers on its own when it comes back |
| 🔄 **Updates** | Signed updates download quietly in the background and wait for you: Enn shows **«Reiniciar para actualizar»** (restart to update) and never restarts on its own |
| 🩺 **Bug reports** | *Ajustes → Acerca de Enn → Copiar diagnóstico* (Settings → About → Copy diagnostics) copies the version, Windows build, audio mode and recent warnings, with paths and titles hidden |

## Install

1. Download `Enn_<version>_x64-setup.exe` from [**Releases**](https://github.com/SaintChoppa/enn/releases).
2. Run it. It installs for your user only (no administrator rights needed) and fetches the WebView2 runtime if Windows doesn't already have it.
3. Add your music folder and press play.

Enn's interface is in Spanish for now.

> [!NOTE]
> **0.2 is in beta.** Its installer will appear on Releases when the beta is published; until then the latest release is 0.1.0. Coming from 0.1? Your library, playlists and settings are kept, and a copy of your old data is saved first in `%APPDATA%\com.enn.player\Respaldo 0.1`.

> [!WARNING]
> The installer is not code-signed yet (signing through SignPath Foundation is in progress), so Windows SmartScreen may say *"Windows protected your PC"*. Click **More info → Run anyway**.

## Privacy

Enn has no accounts and sends **no telemetry**. Searching and downloading only happen when you ask. Three things use the network on their own, and every one of them can be turned off on the first-run screen or in Settings:

| Feature | What is sent | To |
|---|---|---|
| Song details (genres, tempo) | Artist and title, or the YouTube id | Deezer, iTunes Search API, YouTube Music (Last.fm only with your own key) |
| Background videos | Artist and title, as a YouTube search | YouTube |
| Downloader updates | Nothing about you: it reads the latest release | GitHub (yt-dlp releases, SHA-256 checked) |

Enn's own update check reads `latest.json` from this repository's releases.

## Under the hood

```mermaid
flowchart LR
    A[Audio file] --> B["Symphonia<br/>decode to f32 stereo<br/>1.5 s ahead, own thread"]
    B --> C["10-band + parametric EQ<br/>tone · balance<br/>ReplayGain · crossfade"]
    C --> D["Polyphase resampler<br/>64-tap windowed sinc"]
    D --> E{Output}
    E --> F[WASAPI shared]
    E --> G["WASAPI exclusive<br/>bit-perfect, 44.1–192 kHz"]
```

The audio callback never touches the disk or waits on the UI: decoding runs ahead on its own thread, and the callback only mixes what is already in memory. Every callback is timed, and any gap long enough to empty the device's queue is written to the log with its cause.

<details>
<summary><b>Where things live</b></summary>

<br>

| Path | What it does |
|---|---|
| `src-tauri/src/decode.rs` | Container and codec handling, f32 normalization, sample-accurate seeking |
| `src-tauri/src/ahead.rs` | Decode-ahead ring buffer, so disk reads never stall the audio callback |
| `src-tauri/src/dsp.rs` | RBJ biquads, 10-band + parametric EQ, polyphase resampler, FFT |
| `src-tauri/src/player.rs` | Stream owner thread, command queue, sample-accurate fades and crossfade |
| `src-tauri/src/exclusive.rs` | WASAPI exclusive mode (bit-perfect, native rates) |
| `src-tauri/src/rg.rs` | EBU R128 loudness analysis (K-weighting, dual gate) |
| `src-tauri/src/perf.rs` | Lock-free timing of every audio callback and glitch log |
| `src-tauri/src/downloader.rs` | Download queue with adaptive parallel workers around yt-dlp |
| `src-tauri/src/video_store.rs`, `video_match.rs` | Background video lookup, download and still-image detection |
| `src-tauri/src/radio.rs`, `insights.rs`, `enrich.rs` | Radio, listening history and online genre tags |
| `src-tauri/src/updates.rs`, `migrate.rs` | Signed updates and the first-run / 0.1 data migration |
| `src-tauri/src/media_keys.rs` | SMTC today, MPRIS-ready for a future Linux port |
| `ui/` | Framework-free HTML, CSS and JS over typed Tauri commands |

</details>

<details>
<summary><b>Design decisions</b></summary>

<br>

**Rust + Tauri instead of Electron.** The audio callback has to return in microseconds or you hear it. A garbage-collected runtime makes that budget much harder to guarantee, and Electron ships a whole Chromium + Node per app for what is, here, a thin UI over native commands. Tauri keeps the web-UI ergonomics with the system's own WebView2 and leaves the real work to Rust.

**A hand-written DSP engine.** No single permissively licensed crate did biquad EQ, polyphase resampling and ReplayGain 2.0 together, wired to a real-time callback. The RBJ cookbook and a windowed-sinc resampler are small enough to reason about and test in isolation, so the whole path from decoder to device buffer can be audited in one place.

**No frontend framework.** The UI is a state machine that polls the engine (every 250 ms while playing, once a second when hidden, every 2 s when idle; engine events wake it at once) and renders into the DOM by hand. For one window and a handful of views, a framework would add a build step and a dependency tree without buying much. The library renders in windows of 500 rows.

</details>

## Build from source

**Requirements:** [Rust](https://rustup.rs) (stable), [Node.js](https://nodejs.org), and the MSVC toolchain on Windows.

```bash
npm install
npm run tauri dev      # run with hot reload for ui/
npm run tauri build    # build the NSIS installer
```

The first build downloads the `yt-dlp` and `ffmpeg` sidecars (they are not stored in the repository), so the installer works out of the box.

**Tests**

```bash
npm run lint && npm test     # UI: ESLint and node:test suites in ui/tests
cd src-tauri && cargo test   # engine: DSP, decoding, loudness, library, downloads, radio, migration…
```

CI runs rustfmt, Clippy, the Rust tests and the UI lint and tests on Windows, Linux and macOS for every push. Releases are built by `.github/workflows/release.yml` when a `v*` tag is pushed.

## Known issues

- **Unsigned installer:** SmartScreen warns until code signing is approved (see [Install](#install)).
- **Antivirus:** some products flag `yt-dlp.exe` or `ffmpeg.exe`. They are the official builds: yt-dlp from its GitHub releases, FFmpeg "essentials" from gyan.dev.
- **Preview "403":** YouTube refuses the 10-second preview for a few songs; downloading them still works.
- **Memory:** about 600 MB with the window open and a background video playing, most of it WebView2; much less when hidden in the tray.
- **Windows only** for now. A Linux port (ALSA/PipeWire + MPRIS) is planned.

## Contributing

Bug reports and ideas are welcome: use the [bug report](https://github.com/SaintChoppa/enn/issues/new?template=bug_report.md) or [feature request](https://github.com/SaintChoppa/enn/issues/new?template=feature_request.md) templates, and paste the output of *Copiar diagnóstico* into bug reports. Before starting anything bigger than a small fix, please read [CONTRIBUTING.md](CONTRIBUTING.md) and open an issue first so we can agree on the approach.

## Responsible use

The downloader is for content you have the right to download: your own, content whose author allows it, or what the law in your country allows for personal use. Please respect each service's terms.

## License

Enn is released under the [MIT License](LICENSE).

It ships with [yt-dlp](https://github.com/yt-dlp/yt-dlp) (The Unlicense), [FFmpeg](https://ffmpeg.org) (GPLv3 build, run as a separate program), the IBM Plex Sans font (SIL OFL 1.1) and Rust libraries under permissive licenses and MPL-2.0. All license texts are in [`ui/licenses/`](ui/licenses) and inside the app (*Ajustes → Acerca de Enn → Ver licencias*); `node scripts/licenses.mjs` regenerates the Rust list.

<div align="center">
<br>
<sub>Made with Rust, Tauri and too many hours of listening.</sub>
</div>
