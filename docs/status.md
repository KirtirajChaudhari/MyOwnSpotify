# Timbra preview · 2026-12-14

Development preview 0.1.0. The highest complete sequential gate is M1. M2–M7 have implemented and tested portions. This is not a full release. Local results below are from Windows 11 (10.0.26300), Node 22.15, npm 11.19, FFmpeg 8.1.2 and Chrome 159.0.8154.58. See [research](research.md) for the initial environment and [release checklist](release-checklist.md) for publication requirements.

## Platform status

| Target | State | Evidence |
| --- | --- | --- |
| Web (Chrome, Windows) | Preview. Playback, EQ, offline restart, handoff and rooms passed. | `npm run e2e`, `npm run media`, `npm run offline`, `npm run multi` |
| Self-hosted server | Preview. Backup and restore passed on Windows. | `npm test` and the [operations guide](operations.md) |
| Docker Desktop 29.4.2 | Image build, health checks, backup and restore passed. | Both the original and restored containers became healthy. The restored instance accepted the original invitation. |
| Windows desktop (Electron) | Unsigned x64 package built. Electron smoke test decoded audio. | `npm run desktop` builds the package. Smoke test measured 44.65 s of audio with nonzero PCM. |
| Linux x64 desktop | Unsigned package built. Headless decode only. | Debian container, Xvfb and an isolated smoke process without Chromium sandbox. Normal launch could not create a namespace. No audio device. |
| macOS desktop | Unbuilt, untested | Requires macOS runner and native integration checks. |
| Android and iOS (Expo SDK 58) | Both JavaScript bundles built. No native builds or device tests. | `npm run bundle` in `mobile/` produced both platform entries in `artifacts/mobile/metadata.json`. |

Firefox, Safari, mobile interruptions, hardware media keys and subjective listening remain untested. The mobile exports require a native runtime.

## Verification by milestone

### M0–M2 · Build, playback and media

- `npm run build`, `npm run check` (Prettier, Biome and TypeScript) and `npm test` (10/10) passed. Type checking currently covers shared logic and selected server modules.
- The Chrome journey passed with outbound requests blocked. It checked transport, queue restoration and Unicode MP3 import. Screenshots are in `docs/home-*.png`.
- `npm run media` detected audio output for MP3, FLAC, WAV, AAC in M4A, Ogg Vorbis and Opus. See the generated `artifacts/codecs.json`. Mounted WAV scanning, moves, corrupt files, range requests and permissions passed server tests. The live Commons digest and FFmpeg decode passed separately.
- **EQ response passed.** With equal 60 Hz and 1,400 Hz input tones, Bypass and Flat differed by less than 1 dB between tones. Bass put 60 Hz 4.30 dB above 1,400 Hz and reduced the peak compared with Flat. See `tests/media.js` and the generated `artifacts/eq-response.json`.

### M3–M4 · Server, recovery and clients

- Server tests passed for two users, revoked sessions, database migration and SQLite restore. The [backup and restore procedure](operations.md) was checked with a fresh data directory. `admin.js backup` refused to overwrite an existing file. The restored server returned `{"ok":true}` from `/health` and retained the invited account.
- The Docker drill used two isolated Compose projects with separate volumes and no published host ports. After copying a live backup to the host and restoring it as `/data/library.sqlite` in the new volume, `/health` returned `{"ok":true}` and login with the original invitation returned HTTP 200.
- **A08 passed.** `npm run offline` interrupted a download, restarted it and reopened Chrome with the server stopped. Playback, seek, signal and an offline playlist save survived the restart. The same run passed private history (A12) and fallback from a failed remote source (A13).

### M5 · Recommendations

`node scripts/evaluate.js` used 120 synthetic items and 48 five-event prefixes, holding out the sixth event at K=5. The baseline remains active. These results do not establish real listener preferences.

| Model | Recall | NDCG | Coverage | Diversity |
| --- | ---: | ---: | ---: | ---: |
| Baseline | 0.1042 | 0.0403 | 0.375 | 5 |
| TF-IDF | 0 | 0 | 0.9333 | 5 |

### M6 · Transfer, rooms and feeds

- **A09 passed.** The source showed why a device-only file could not transfer and kept playing it. The target did not receive the file.
- **A11 passed.** A late guest saw the unavailable-track message and stayed paused. Requesting the file directly returned HTTP 404.
- `npm run multi` also verified that removing a guest stopped playback. Two Chrome loopback runs measured transfer gaps of 474 and 453 ms, position errors of 73 and 93 ms, and late-join drift of 77 and 99 ms. These are local observations.
- A bearer-authenticated peer feed between instances returned a RIFF range and refused access after withdrawal.

### M7 · Release checks

Twelve axe scans passed after fixes to visible names and the seek target size. The local audit previously reported zero vulnerabilities after the scoped `@expo/fingerprint` minimatch override. CI includes `npm run check`, but the GitHub Actions jobs remain unverified. An isolated install of the source ZIP reproduced all 22 generated files and passed Node tests, Chrome playback, backup and restore. Owner confirmation of the provisional MIT licence and copyright line, and private reporting contacts are still open.

## Requirements and next work

Last check for all rows below was 2026-12-14. Local only. The latest full run is artifacts/verified.log. [Verification](verification.md) maps the regression IDs. Run npm run verify from an installed checkout. Run python scripts/clean_check.py after packaging for an independent install. No CI, store, physical mobile or signing evidence.

| ID and gate | Target and state | Working path and evidence | Next unmet check or implementation |
| --- | --- | --- | --- |
| M0 | Windows verified | docs/research.md, server/main.js, REA capture | No dependency on REA at runtime |
| M1 | Web verified in Chrome | tests/browser.js, generated music, screenshots | Keep first-run test mandatory |
| F01 M2 | Server and browser partial | web/files.js, server/scan.js, server/feed.js, shared/commons.js. Direct live Chrome signal from Leechfoot and independent digest check. | Extend embedded mount art, interrupted scans, additional source equivalence, expiry and pagination |
| F02 M2 | Chrome partial | web/player.js, shared/queue.js, tests/media.js, actual compact demo variant and tones | Expand delayed callback and decoder failure tests, non-Chrome and native codec checks. Quality selection currently only changes demos. |
| F03 M2 | Browser partial | web/main.jsx, shared/find.js, tests/privacy.test.js | Larger library storage, unambiguous artist and edition IDs, round-trip imports and advanced playlist filters |
| M3 | Standalone server checks passed | server/store.js, tests/server.test.js, scripts/container_restore.py, tests/migration.test.js | Single mount owner. Harden shared-device sign-out, simultaneous profile changes, long scans and recovery under load. |
| F05 M4 | Guest web verified subset | tests/recovery.js and tests/media.js cover timed seek, pause and restart of download, cold boot and offline playlist | Signed-in offline start currently selects guest. Offline edits require explicit sync. Test quota eviction, reconnect conflicts and storage denial. |
| F09 M4 | Windows and Linux smoke only | desktop/main.mjs, artifacts/desktop.log, artifacts/linux-smoke.log. Windows stderr included GPU and cache diagnostics despite exit 0. | Check sandboxed native Linux launch, Windows GPU warnings, desktop file integration and hardware keys, build on macOS |
| F09 M4 | Android and iOS unverified native | mobile/index.js, mobile/app.json. Android prebuild generated AudioControlsService and foreground playback permissions. | Windows has Java 8 JRE only and no Android SDK, adb, Xcode or Apple SDK. Run native workflow with configured SDKs, then A15, headset, focus, orientation and storage checks on hardware. Expand mobile library and server parity. |
| F04 M5 | Baseline active, experimental model offline | shared/discovery.js and scripts/evaluate.js | Evaluate a better scorer with consented temporal data before switching. Improve onboarding and reset semantics. |
| F08 M5 | Web partial | web/listening.jsx, tests/privacy.test.js | Verify multi-device deduplication, cross-boundary plays, recap preview sharing and durable event sync |
| F06 M6 | Web partial | web/live.jsx, server/live.js, tests/transfers.test.js and tests/multi.js | Inject network partitions and late acknowledgements through actual clients. Recheck ownership after session loss. |
| F07 M6 | Server and web partial | tests/server.test.js, tests/multi.js, web/extra.jsx | Automated editor convergence through rendered clients, active revocation, moderated reporting workflow and wide-area room drift |
| M7 | Local preview packaged | scripts/package.py, artifacts/SHA256SUMS, artifacts/dependencies.json. No remote or CI runs. | Complete manual reviews, broader performance runs and all native release gates before publication |

tests/publishing.js passed the mounted draft, credits, thumbnail, publication, peer range and withdrawal journey. Resume M2 at interrupted scan and embedded artwork coverage, then test duplicate identities across multiple sources. For remote operation review docs/contracts.md and docs/operations.md. Source, web, Windows, Linux and mobile JavaScript archives are local under artifacts/. No credentials or real listening records belong in this file.
