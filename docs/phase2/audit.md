# Phase 2 audit of Timbra 0.1.0 · 2026-12-14

Baseline commit `8d37f69`, tagged locally as `phase2-baseline` and not pushed. The working tree was clean apart from the untracked Phase 2 brief. Environment: Windows 11 10.0.26300, Node 22.15.0, npm 11.19, Chrome 159.0.8154.58, FFmpeg 8.1.2, Docker 29.4.2. Logs are in `docs/phase2/evidence/baseline/`.

## Checks rerun today

| Check | Result | Log |
| --- | --- | --- |
| `npm ci`, plus `npm audit` for the root and `mobile/` | Passed. 0 vulnerabilities in both lockfiles. | `npm-ci.log`, `audit.log` |
| `npm run verify`: build, Prettier, Biome, tsc, 10 Node tests, 6 browser suites, evaluation | Passed (exit 0) | `verify.log` |
| `docker build` and a container `/health` check | Passed | `docker-build.log`, `docker-health.log` |
| `python scripts/container_restore.py` (backup, restore into a clean container, sign-in) | Passed | `container-restore.log` |
| `npm run desktop` and the Windows Electron smoke test | Passed. 44.65 s decoded with nonzero PCM. | `desktop-build.log`, `desktop-smoke.log` |
| Mobile `npm run bundle` | Android and iOS JavaScript bundles built | `mobile-bundle.log` |
| First-listener walkthrough of 13 routes at 1440 and 390 px | Screenshots and visible text captured | `screens/` |

These were **not** rerun: the Linux package smoke test (it needs a Linux container session), `scripts/package.py` and `scripts/clean_check.py` archives, and `npm run live`. They stay **unverified (0.1.0 claim)**.

## Works

These behaviours are locally verified today.

- Playback of local and demo audio: seek, queue, Play Next, duplicates, repeat, shuffle, and restore after reload (A01–A03).
- Decoding in Chrome of MP3, FLAC, WAV, M4A, Ogg Vorbis and Opus.
- EQ response measured on the real output graph.
- Byte ranges, including 416 responses; mounted-folder scan, moved and corrupt files; and isolation between two users (A04–A06).
- Interrupted download, then playback after a cold browser start with the server stopped (A08).
- Private history and recovery from a failed remote source (A12, A13).
- Handoff, listening rooms, a refused transfer and a late join without a source, all on loopback (A09–A11).
- Server publishing and withdrawal, plus the peer feed.
- SQLite backup and restore, including a Docker round trip (A14).
- The Windows Electron package decodes audio.

## Broken or unreachable for a real listener

- **No real music in the default experience.** Home, Search, Queue, Release and Artist show only five synthesised tracks by fictional artists (Mira Vale, North Pier, Echo Field, June Lake, Forma) under a "DEMO SESSION" banner. The only real recording is hidden behind *Add my music → Add open recording*. This matches the owner's report (`screens/home-1440.png`).
- **Account features need a terminal.** A one-time code can only come from `node server/admin.js invite`. Handoff, listening rooms, collaborative playlists, server libraries and publishing are therefore unreachable for a non-technical user. Now Playing says "Sign in under Settings for devices and listening rooms."
- The artist page labels its main action "Play release".
- Search and Library filters show raw field names: "title", "artist", "album", "genre".

## Stubbed

- The mobile client is a flat list of demos and device copies with index-based playback. It does not use the shared queue, does not persist state and has no server library.
- The Jamendo adapter is disabled. Only one external recording is hard-coded (`shared/commons.js`). There is no provider interface.
- Recommendations use a deterministic baseline. The learned model is evaluated only on 120 synthetic items.
- Quality selection only changes the demos (stated in the 0.1.0 status).
- The macOS, iOS and Android native builds are not built.

## Misleading

- `docs/status.md` described M2–M7 as "implemented and tested portions" with a verified web platform. The tests are real, but the product a listener sees contains no real artists. Test counts overstated product readiness.
- Settings shows developer telemetry: "Current tab · 0 playback starts or resumptions · 0 stalls · 5 queued".
- Now Playing shows raw player state ("Now playing · ready") and pipeline jargon ("WAV · 32 kHz · Direct").
- "Explore releases" presents fictional albums as if they were a catalogue.
- The recap and statistics count demo plays as listening.

## Code health

- Size: 3,972 lines across server, web and shared code. `web/main.jsx` has 1,141 lines and mixes routing, eleven screens and dialogs. `server/api.js` has 402 lines and holds every route in one function.
- Formatting: Prettier, Biome (error level) and tsc pass. Type checking covers only shared code and selected server modules.
- Data model: `media.meta` is a JSON blob per file. There are no artist, release, recording, credit or source tables, so the server cannot model several providers, credits or 50k-track search.
- Scanning is sequential. It hashes the full content of every new file with SHA-256. It does not split artists, read folder art or detect mojibake.
- Search is a linear in-memory scan with accent folding and a one-edit typo match. It has no transliteration. The 0.1.0 measurement was a p95 of 16 ms at 10k rows in process.
- Dependencies: 0 known vulnerabilities. Every runtime licence is permissive and compatible with MIT (`THIRD_PARTY_NOTICES.md`).
- Declared licence: MIT, "Copyright (c) 2026 the respective contributors". This still needs owner approval.
- Test gaps: no tests for real external providers, no catalogue entities, no gapless playback or loudness normalisation, no scans at library scale, and no UI-reachability checks for account features.

## Keep / Refactor / Replace

| Component | Evidence | Decision | Reason |
| --- | --- | --- | --- |
| `shared/queue.js` | A02 and 800 randomised edits pass | Keep | Stable entry identity, and it is small |
| `server/http.js` range handling | A04 full, partial, suffix and 416 pass | Keep | Matches the standard and is tested |
| `web/player.js` engine and EQ graph | A01, A03 and EQ response pass | Refactor | Needs a source-provider hook, gapless playback and normalisation. One engine is fine. |
| `server/store.js` schema | Migrations and restore pass. The `media` table is a JSON blob. | Refactor (new migrations) | Blocks a multi-provider catalogue and 50k-track search. Fix it in place with entity tables, not a new database. |
| `server/scan.js` | A05 passes. Sequential full hashing. | Refactor | Needs scale, artist splitting, art and mojibake handling |
| `shared/find.js` search | Search tests pass. Linear scan. | Refactor | Add transliteration, credits, and an index for 50k tracks |
| `shared/catalog.js` demos | Visible on Home | Replace in the default experience | Move to developer samples that are off by default (brief P2-2) |
| `shared/commons.js` single source | Live digest passed in 0.1.0 | Replace | Becomes one entry in a provider registry with rights records |
| `web/main.jsx` | 1,141 lines | Refactor | Split screens into modules during the P2-9 redesign |
| `server/api.js` | 402 lines, all routes in one function | Refactor | Split into route modules as the catalogue routes grow |
| `server/live.js` handoff and rooms | A09–A11 pass | Keep | Works. Reachable only after an account exists. |
| Account bootstrap (CLI invite only) | No UI route | Refactor | Add an in-app first-owner wizard (P2-11) |
| `shared/discovery.js` | Baseline beats TF-IDF on synthetic data | Keep the baseline, redo the evaluation | See P2-7 |
| `desktop/main.mjs` | Smoke test passes | Keep | Needs an installer and folder access (P2-10) |
| `mobile/index.js` | The bundle builds | Refactor | Should reuse the shared queue and catalogue |
| Docker deployment | Build, health and restore pass | Keep | Add a first-owner wizard and an upgrade path |
