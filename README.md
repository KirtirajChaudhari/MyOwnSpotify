# Timbra

Timbra is an open-source music player and self-hosted library. A fresh install plays music right away. It needs no account, subscription, advertising or API key. Bring your own files, mount a home-server collection, or start with the built-in demo.

**Status: development preview, version 0.1.0.** Features are not all complete, and none are release-verified. `docs/status.md` is the authoritative record of what has been checked, on which platform, and what is still open.

![Timbra home screen on a wide display](docs/home-1440.png)

<p>
<img src="docs/home-820.png" alt="Home screen at tablet width" width="320">
<img src="docs/home-390.png" alt="Home screen at phone width" width="180">
</p>

## Quick start

Prerequisites: [Node.js](https://nodejs.org/) 22.15 or newer and npm. Tested on Windows 11 with Node 22.15.

```sh
npm ci        # one-time package download
npm start     # builds the client, then serves http://127.0.0.1:4173
```

Open <http://127.0.0.1:4173> and press **Try the demo**. Five short original instrumentals play with no network connection. Press **Add my music** to choose audio files. They are copied into this browser's storage on this device and are not uploaded.

To stop, press `Ctrl+C`. Stopping keeps all data. To learn where data lives and how to back it up, see [docs/operations.md](docs/operations.md).

### Self-hosting with Docker

```sh
MEDIA_PATH=/srv/music MEDIA_OWNER=alice docker compose up -d --build
docker compose exec timbra node server/admin.js invite alice
```

The service binds to `127.0.0.1:4173` and mounts your music read-only. For remote access over HTTPS, backups, restore and upgrades, see [docs/operations.md](docs/operations.md). Every configuration option is listed in [.env.example](.env.example).

## What a listener can do today

- Search across titles, artists, albums and genres. Search ignores accents, tolerates one typo and keeps original scripts.
- Play, pause, seek, skip, shuffle and repeat (off, one, all). Use Play Next, add to the queue, reorder, remove and clear upcoming. Duplicate entries keep separate identities.
- After a reload, the queue, current track and position are restored, paused.
- Like songs, follow artists and create, reorder and delete playlists. Export and import playlist references.
- Import local files (MP3, FLAC, WAV, AAC/M4A, Ogg Vorbis, Opus) and read their tags. Duplicate files are detected by content hash.
- Use a 6-band equalizer with a preamp, automatic headroom, bypass, Flat and Bass presets.
- Download permitted tracks for offline playback. Streaming-only sources refuse downloads.
- Load user-supplied timed lyrics (LRC) with click-to-seek. Timbra does not fetch or scrape lyrics.
- See a listening history, a yearly recap computed from real playback, and private listening mode.
- Get recommendations with a stated reason, plus Dismiss, Play less and opt-out.
- With a server account: index a mounted folder, publish tracks to other members, share playlists with editor or viewer roles, transfer playback between devices, and host listening rooms.

## Platform status

| Target | State | Evidence |
| --- | --- | --- |
| Web (Chrome, Windows) | Preview. Playback, EQ, offline restart, handoff and rooms passed. | `npm run e2e`, `npm run media`, `npm run offline`, `npm run multi` |
| Self-hosted server | Preview. Backup and restore passed on Windows. | `npm test` and the [operations guide](docs/operations.md) |
| Docker Desktop 29.4.2 | Image build, health checks, backup and restore passed. | Both the original and restored containers became healthy. The restored instance accepted the original invitation. |
| Windows desktop (Electron) | Unsigned x64 package built. Electron smoke test decoded audio. | `npm run desktop` builds the package. Smoke test measured 44.65 s of audio with nonzero PCM. |
| Linux x64 desktop | Unsigned package built. Headless decode only. | Debian container, Xvfb and an isolated smoke process without Chromium sandbox. Normal launch could not create a namespace. No audio device. |
| macOS desktop | Unbuilt, untested | Requires macOS runner and native integration checks. |
| Android and iOS (Expo SDK 58) | Both JavaScript bundles built. No native builds or device tests. | `npm run bundle` in `mobile/` produced both platform entries in `artifacts/mobile/metadata.json`. |

Firefox and Safari have not been tested. There has been no human listening test. Waveform and decoder checks do not establish subjective quality.

## Supported formats

The browser decodes audio natively. Timbra does not transcode. Chrome on Windows decoded all six formats in `node tests/media.js`. Results are recorded in `artifacts/codecs.json`, which is generated and not committed.

| Format | Extension | Chrome (Windows) |
| --- | --- | --- |
| MP3 | .mp3 | Decoded |
| FLAC | .flac | Decoded |
| WAV (PCM) | .wav | Decoded |
| AAC | .m4a, .aac | Decoded (.m4a tested) |
| Ogg Vorbis | .ogg | Decoded |
| Opus | .opus | Decoded |

The interface shows each track's real source format. Playback is direct. Timbra never claims bit-perfect output, because the equalizer and volume process the signal.

## Development

| Task | Command |
| --- | --- |
| Build the client into `dist/` | `npm run build` |
| Unit and integration tests after build | `npm test` |
| Full local web suite including interrupted downloads, cold restart, accessibility and performance | `npm run verify` |
| Package after building | `node scripts/inventory.js` then `python scripts/package.py` |
| Browser journey (play, seek, queue, save, reload, import, no external requests) | `npm run e2e` |
| Format matrix, offline download, equalizer response | `node tests/media.js` |
| Two clients: handoff, listening room, refused transfer | `node tests/multi.js` |
| Recommendation evaluation (synthetic data) | `node scripts/evaluate.js` |
| Live check of the Wikimedia Commons source (uses the network) | `node scripts/live.js` |
| Windows/macOS/Linux desktop package for the current OS | `npm run desktop` |
| Mobile bundle | `cd mobile && npm ci && npm run bundle` |

The browser tests use an installed Google Chrome by default. Set `BROWSER=chromium` to use Playwright's bundled Chromium after `npx playwright install chromium`. `tests/browser.js` and `tests/media.js` call `ffmpeg` to create test files, so FFmpeg must be on `PATH`.

Repository layout:

| Path | Contents |
| --- | --- |
| `web/` | Preact client: player engine, screens, styles |
| `server/` | HTTP server, API, SQLite store and migrations, folder scanner, live sessions, catalogue feed |
| `shared/` | Logic shared by client, server and tests: queue, search, lyrics, recommendations, statistics, catalogue |
| `desktop/` | Electron shell |
| `mobile/` | Expo client |
| `scripts/` | Build, demo audio and art generators, evaluation, packaging |
| `tests/` | Node tests (`*.test.js`) and Playwright browser tests |
| `docs/` | Status, architecture, research log, operations |

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## Rights and sources

The software licence does not cover music. The demo tracks and artwork are generated by this repository's scripts. The one external recording is a CC0 file from Wikimedia Commons, which is fetched only when you ask and checked against a fixed hash. Device imports stay local. Only an authorized owner can publish from the server mount. Publishing requires you to confirm you hold the rights, and you can withdraw it. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Timbra is an independent project. It is not affiliated with, endorsed by or connected to Spotify or any other streaming service. It does not use their APIs, content or branding.

## Licence

MIT. See [LICENSE](LICENSE). The licence choice is provisional and needs the owner's review before publication.

## Running preview packages

For the source ZIP run the quick start from its extracted directory. For the web ZIP use `npm ci --omit=dev` then `node server/main.js`. For the Windows ZIP extract the whole directory and launch `electron.exe`. Treat it as unsigned development software. The Electron package uses a separate browser profile and loopback port. Quit from the application menu.

For Linux extract the unsigned tarball on an x64 desktop with GTK, NSS and ALSA libraries and run `./electron` inside the extracted directory. Keep Chromium sandboxing enabled. A regular desktop launch still needs verification.

For native development, run the root build first. In `mobile/`, run `npm ci`, `node prepare.cjs`, then `npm run android` with a configured Android SDK and JDK or `npm run ios` on macOS with Xcode. The mobile JS archive needs a compatible native runtime. It cannot be installed as an application.

See [contracts](docs/contracts.md), [verification results](docs/status.md#verification-by-milestone) and [milestone status](docs/status.md).

## Known limitations

- The web client keeps imports, downloads and history in browser storage. That storage can be evicted, and it does not sync between devices.
- Server playlists use optimistic versioning. A conflicting edit is refused, and the editor must refresh and reapply it.
- Device handoff and listening rooms use HTTP polling (about 550 ms), not push. They have been measured only on loopback.
- The learned recommendation model did not beat the baseline on synthetic data, so the baseline stays active.
- Native mobile background playback, lock-screen controls and interruption handling are implemented through `expo-audio` but have not been tested on a device.
- Desktop media keys rely on Chromium's Media Session support. They have not been tested with hardware keys.
