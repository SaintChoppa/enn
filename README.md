# Enn

A lightweight, high-fidelity music player for Windows, written in Rust with a native-feeling web UI (Tauri 2). No subscriptions, no telemetry, no cloud: decoding, mixing, equalization and output all happen locally.

![Enn](docs/enn-ui.png)

## Why Enn

Most players force a trade-off: commercial catalog apps are heavy and phone home; audiophile players demand a steep setup. Enn takes a deliberate middle path:

- **Very low resource usage** — a real-time engine in Rust, a framework-free UI, no background services.
- **Broad format support** — MP3, FLAC, WAV, AIFF, OGG/Vorbis, M4A (AAC/ALAC), CAF via [Symphonia](https://github.com/pdeljanov/Symphonia).
- **Serious audio quality** — 32-bit float pipeline, polyphase resampler, 10-band EQ, ReplayGain 2.0 loudness normalization.
- **Instant to use** — add a folder, click a song, it plays.

## Features

| Area | Details |
|---|---|
| Two faces | **Simple**: a calm now-playing screen with the cover, a background video or visualizer and the essentials. **Studio**: library, 10-band + parametric EQ and live telemetry side by side |
| Audio engine | Symphonia decode → f32 stereo → 10-band + 4 parametric biquad EQ (RBJ) → bass/treble/balance → polyphase resampler (64-tap Blackman-windowed sinc, 256 phases) → WASAPI shared (CPAL) or **exclusive bit-perfect** output at the file's native sample rate (44.1–192 kHz) |
| Loudness | ReplayGain 2.0 (EBU R128 K-weighting, double gating) analyzed in the background with visible progress, applied per track; crossfade between songs |
| Library | Recursive folder scan, tag reading, advanced search (`artist:`, `album:`, `format:`, `favorite:`), favorites, sortable **artists, albums, genres, years and activity** collections, tag editor, M3U/M3U8 and app playlists |
| Downloads | Search YouTube Music from inside Enn, **listen 10 s before downloading**, download single songs or whole albums (M4A/MP3/FLAC) with parallel workers, retries and clear errors; or paste a link from any yt-dlp site |
| Radio and recommendations | Radio that "follows the thread" of what's playing using your own library, plus "you might like" cards; genres and tempo come from Deezer, iTunes and YouTube Music (optional, see Privacy) |
| Background video | The official video of the song behind the music (downloaded once, kept up to 2 GB, never on metered connections), or a "living cover" when there is none |
| Personalization | Colors from the cover art, background, edge flash on the beat, motion level |
| System integration | SMTC media keys (Windows), global hotkeys (Ctrl+Alt+P/←/→/S/M), system tray, output device picker, mini mode, start with Windows, portable mode |
| Updates | Checks GitHub 30 s after start and every 6 h, downloads silently, verifies the signature and shows **«Reiniciar para actualizar»** (restart to update) — it never restarts on its own |

## Architecture

```
Audio file
     │
     ▼
 Symphonia ── decode to f32 stereo PCM, 1.5 s ahead on its own thread
     │         (the audio callback never touches the disk)
     ▼
 10-band + parametric EQ · tone · balance · ReplayGain gain · crossfade
     │
     ▼
 polyphase resampler (to device rate)
     │
     ▼
 WASAPI shared (CPAL) or exclusive ── speakers or chosen output
```

- `src-tauri/src/decode.rs` — container/codec handling, f32 normalization, sample-accurate seeking
- `src-tauri/src/ahead.rs` — decode-ahead ring buffer, so disk reads never stall the audio callback
- `src-tauri/src/dsp.rs` — RBJ biquads, 10-band + parametric EQ, polyphase resampler, FFT
- `src-tauri/src/player.rs` — stream owner thread, command queue, sample-accurate fades and crossfade
- `src-tauri/src/exclusive.rs` — WASAPI exclusive mode (bit-perfect, native rates)
- `src-tauri/src/rg.rs` — EBU R128 loudness analysis (K-weighting, dual gate)
- `src-tauri/src/art.rs` — embedded cover extraction with on-disk cache
- `src-tauri/src/waves.rs` — waveform peak analysis with on-disk cache (kept in the engine; the UI no longer draws it)
- `src-tauri/src/media_keys.rs` — SMTC now, MPRIS-ready (Linux port planned)
- `src-tauri/src/downloader.rs` — download queue with adaptive parallel workers around yt-dlp
- `src-tauri/src/video_store.rs`, `video_match.rs` — background video lookup, download and still-image check
- `src-tauri/src/radio.rs`, `insights.rs`, `enrich.rs` — radio, listening history and online genre tags
- `src-tauri/src/updates.rs`, `migrate.rs` — signed updates and the first-run / 0.1 data migration
- `ui/` — framework-free HTML/CSS/JS over typed Tauri commands

The UI asks the engine for its state every 250 ms while music plays (once a second with the window hidden, every 2 s when idle) and engine events wake it at once; the library renders in windows of 500 rows.

## Install

Download `Enn_<version>_x64-setup.exe` from [Releases](https://github.com/SaintChoppa/enn/releases). It installs for your user only (no administrator rights) and fetches the WebView2 runtime if Windows doesn't have it.

While the installer is not code-signed yet, Windows SmartScreen may say *"Windows protected your PC"*. Click **More info → Run anyway**. Code signing through SignPath Foundation is in progress.

Coming from Enn 0.1? Your library, playlists and settings are kept; a copy of your old data is saved in the `Respaldo 0.1` folder next to Enn's data (`%APPDATA%\com.enn.player`).

## Privacy and network

Enn has no accounts and sends **no telemetry**. Searching and downloading only happen when you ask. Three things use the network on their own, and all three can be turned off (first-run screen or Settings):

| What | What is sent | Where |
|---|---|---|
| Song data (genres, tempo) | Artist and title, or the YouTube id | Deezer, iTunes Search API, YouTube Music; Last.fm only with your own key |
| Background videos | Artist and title (a YouTube search) | YouTube |
| Downloader updates | Nothing about you (it reads the latest release) | GitHub (yt-dlp releases, SHA-256 checked) |

Enn's own update check reads `latest.json` from this repository's releases.

## Responsible use

The downloader is for content you have the right to download: your own, content its author allows to be downloaded, or what the law in your country allows for personal use. Respect each service's terms.

## Reporting a bug

**Ajustes → Acerca de Enn → Copiar diagnóstico** (Settings → About → Copy diagnostics) copies Enn's version, Windows version, audio output mode and the latest warnings, with paths and titles hidden. Paste it into a [bug report](https://github.com/SaintChoppa/enn/issues/new?template=bug_report.md). Nothing leaves Enn unless you paste it. The full log is in `%APPDATA%\com.enn.player\logs\enn.log`.

## Known issues

- **Unsigned installer**: SmartScreen warning (see Install) until code signing is approved.
- **Antivirus**: some antivirus products flag `yt-dlp.exe` or `ffmpeg.exe` as suspicious. They are the official builds (yt-dlp from its GitHub releases, FFmpeg "essentials" from gyan.dev).
- **Preview "403"**: YouTube refuses the 10-second preview of a few songs; downloading them still works.
- **Memory**: about 500 MB with the window open (WebView2 included); much less when hidden in the tray.
- **Windows only** for now; a Linux port is planned.

## Build

Requirements: [Rust](https://rustup.rs), Node.js (for the Tauri CLI), and on Windows the MSVC toolchain.

```bash
npm install
npm run tauri dev      # run in development
npm run tauri build    # produce the NSIS installer
```

On first build, `build.rs` downloads the `yt-dlp` and `ffmpeg` sidecars (not stored in the repository) so the installer works out of the box.

## Testing

```bash
npm run lint && npm test     # UI: ESLint and node:test suites in ui/tests
cd src-tauri && cargo test   # engine: DSP, decoding, loudness, library, downloads, radio, migration…
```

Releases are built by `.github/workflows/release.yml` when a `v*` tag is pushed.

## Design decisions

**Rust + Tauri over Electron.** The audio engine runs on its own thread with
a lock-free-ish command queue feeding the device callback — that callback
has to return in microseconds or you get audible glitches. A GC'd runtime
(Node/Electron's main process) makes that latency budget much harder to
guarantee, and Electron ships a full Chromium + Node runtime per app (100+
MB) for what is, here, a thin HTML/CSS/JS shell over native commands. Tauri
gives the same "web UI" ergonomics with the OS's own webview and a
native Rust backend doing the actual audio work.

**A hand-rolled DSP engine instead of a library.** There isn't a mature,
permissively-licensed Rust crate that does biquad EQ + polyphase resampling
+ ReplayGain 2.0 loudness analysis together the way this project needed them
wired to a real-time callback; the alternative was several dependencies with
different conventions and a lot of glue. The RBJ biquad cookbook and a
windowed-sinc polyphase resampler are well-documented, small enough to
reason about and test in isolation (see `dsp.rs`'s own regression tests),
and mean the whole signal path from decode to device buffer is auditable in
one place rather than spread across FFI boundaries.

**No framework on the frontend.** The UI is a state machine polling a Rust
backend (every 250 ms while playing) and rendering diffs into the DOM by hand. At this
scale (one window, a handful of views) a framework's reactivity model buys
little and costs a build step, a bundle, and a dependency tree — plain
functions over `document.getElementById` stay simpler to read end to end.

## Roadmap

Linux port (ALSA/PipeWire + MPRIS) and more — tracked in the project notes.

## License

Enn is [MIT](LICENSE). It ships with yt-dlp (The Unlicense), FFmpeg (GPLv3 build, run as a separate program), the IBM Plex Sans font (SIL OFL 1.1) and Rust libraries under permissive licenses and MPL-2.0. All texts are in [`ui/licenses/`](ui/licenses) and inside the app (Ajustes → Acerca de Enn → Ver licencias). `node scripts/licenses.mjs` regenerates the Rust list.
