# Timbra status · 2026-12-14

Development preview 0.1.0, now in Phase 2. This file is a log of observations. If it disagrees with observed behaviour, trust the behaviour and correct this file.

Status words follow brief Section 5: planned · implemented/unverified · locally-verified · live-verified · device-verified · listener-verified · failing · blocked. Claims from 0.1.0 that were not rerun are marked **unverified (0.1.0 claim)**.

Environment: Windows 11 10.0.26300, Node 22.15.0, npm 11.19, Chrome 159.0.8154.58, FFmpeg 8.1.2, Docker 29.4.2. There is no Android SDK, Xcode or physical mobile device. Baseline logs are in `docs/phase2/evidence/baseline/`. The audit is in `docs/phase2/audit.md`. Phase 2 work is on the local branch `phase2`; the baseline is tagged `phase2-baseline`. Nothing has been pushed.

**Highest Phase 2 milestone verified in sequence: P2-M0.** P2-M1 has open items, and P2-M2 is blocked on a third full-track source. Highest original milestone verified in sequence: M1.

## Phase 2 milestones

| Milestone | State | Evidence or blocker |
| --- | --- | --- |
| P2-M0 audit and baseline | locally-verified | `docs/phase2/audit.md`, baseline logs, tag `phase2-baseline` |
| P2-M1 research and provider evaluation | implemented/unverified | Repository metadata was measured, but the architecture notes were not verified in code. REA was not run in Phase 2. See `docs/research/competitive-analysis.md`, `docs/catalogue/sources.md` and `docs/decisions/0001`–`0003`. |
| P2-M2 real catalogue live | **blocked**: 2 of the required 3 full-track sources are live | Commons and Internet Archive are live. Jamendo needs the owner's client ID; Audius terms could not be read. Every other M2 item is evidenced below. |
| P2-M3 catalogue model, 50k library, connectors, history import | implemented/unverified: most gates have evidence | B04–B08, B13–B15 pass (below). Open: no Jellyfin connector, no separate entity tables (artist, release, recording, credit) in SQLite yet, no artwork from folders. |
| P2-M4 search, Home, onboarding, radio | implemented/unverified in part | Relevance set and B18 pass; L9 keep-playing passes. No onboarding and no radio seeded from a track. |
| P2-M5 redesign, gapless, loudness | implemented/unverified in part | B17 passes. B16 gapless not implemented. No design direction document or redesign yet. |
| P2-M6 to P2-M8 | planned | No installer, no Android SDK, no first-owner wizard, no 0.1.0 server upgrade test (B19). |

## P2-M2 evidence (2026-12-14)

| Item | State | Evidence |
| --- | --- | --- |
| Starter collection | locally-verified | 21 real recordings, 17 artists, 8 languages plus instrumentals, 80.1 MB, licences CC0/BY/BY-SA only. Built with `npm run starter -- --refresh`; checksums are verified at build. See `docs/catalogue/starter-manifest.json` and `docs/catalogue/evidence/starter-refresh.log`. |
| Internet Archive full tracks | live-verified 2026-12-14 | 25 random tracks decoded end to end. 2 failed, a failure rate of 8%. `evidence/live-sample-2026-12-14-archive.json` |
| Wikimedia Commons full tracks | live: starter files fetched from Commons and played. Sample run 1: 5 of 5 completed decodes passed; 20 of 25 refused or cut off with HTTP 429. Paced run 2 **running** | `evidence/live-sample-2026-12-14-commons-run1.json`, `evidence/sample-commons.log` |
| Jamendo | implemented/unverified | Unit test with an authored fixture. No key configured. |
| Synthetic content removed (B03) | locally-verified | `tests/catalogue.js`; a 0.1.0 install migration keeps the user's data |
| B01, B02, B09, B10, B11, B12 | locally-verified | `docs/phase2/evidence/m2/catalogue.log`, `npm run catalogue` |
| B13 mainstream artist page | live-verified 2026-12-14 (MusicBrainz and Wikipedia) | `npm run catalogue:live`, `m2/artist-mainstream.png` |
| Coverage report | measured for 13 languages; two Commons cells failed on rate limits and are marked "error" | `docs/catalogue/coverage.md` |
| Real-content screenshots | captured at 1440 and 390 px | `docs/phase2/evidence/m2/` |

## Listener criteria

| ID | Criterion | State | Evidence or gap |
| --- | --- | --- | --- |
| L1 | Windows install to first sound in ≤ 5 min without a terminal | failing | No installer yet |
| L2 | First run online: real artists; real music within two clicks | locally-verified | B01: one click plays "Dilli Mein Ude Re" by Ekta Kala Manch, with decoded output signal |
| L3 | First run offline plays real starter recordings | locally-verified with external network blocked (B02); cold launch with the server unreachable not yet tested with the starter set | `tests/catalogue.js` |
| L4 | A library of 1,000+ files looks complete | implemented/unverified | Artist splitting with a protected list (B06) and mojibake repair (B07) are in `shared/names.js` and used by tag reading. Not yet tested at scale. No folder art. |
| L5 | Partial, misspelt or romanised search | locally-verified on an authored set | 132 queries: MRR 0.985, Recall@5 0.985; cross-script 0.90 (`tests/relevance.test.js`). The set was authored alongside the algorithm, so these numbers are optimistic. |
| L6 | Artist page with sourced bio and discography | live-verified for one mainstream artist | B13. No artist images yet (monograms only). |
| L7 | Discovery shelves of real content | implemented/unverified | Starter shelves follow the shelf rules (B18 unit test). One language shelf shows on a fresh install. |
| L8 | Like, save, follow, playlists, import from another service | implemented/unverified | Import with a match report (B14 unit test) |
| L9 | Playback continues after the queue ends | locally-verified | `tests/catalogue.js` L9 |
| L10 | Trust: no dead buttons, no invented numbers | implemented/unverified | Telemetry line removed. Every unavailable item explains why. No automated dead-control audit yet. |

## Platforms

| Target | State | Evidence |
| --- | --- | --- |
| Web, Chrome on Windows | locally-verified | `verify.log`, `m2/catalogue.log` |
| Self-hosted server and Docker | locally-verified at baseline. Docker image not rebuilt since the starter change. | `docker-*.log`, `container-restore.log` |
| Windows desktop (Electron, unpacked, unsigned) | locally-verified smoke test at baseline | `desktop-smoke.log` |
| Linux desktop | unverified (0.1.0 claim) | — |
| macOS desktop and iOS | blocked: needs a macOS host | — |
| Android | JavaScript bundle locally-verified. Native build blocked: no Android SDK. | `mobile-bundle.log` |

## Regression suite

| Case | State | Where |
| --- | --- | --- |
| A01 (Phase 2 definition: real starter track, licence shown) | locally-verified | B01 and B02 in `tests/catalogue.js` |
| A02–A14 | locally-verified 2026-12-14 (rerun after the Phase 2 changes) | `npm test`, e2e, media, offline, multi, publishing, quality |
| A15 | blocked: native device | — |
| B01–B03, B09–B12, L9 | locally-verified | `tests/catalogue.js` |
| B04, B05, B14, B18 | locally-verified (unit, authored fixtures) | `tests/*.test.js` |
| B06, B07 | locally-verified through the real scanner with hand-built ID3v2.3 tags | `tests/scan.test.js` |
| B08 | locally-verified: 50,000 generated files, first scan 139 s (360 files/s, peak RSS 140 MB), rescan 62 s with 0 duplicates (peak RSS 158 MB, down from 457 MB) | `docs/phase2/evidence/m3/scan-50000.json`, Ryzen 5 5600H, Node 22.15 |
| B13 | live-verified 2026-12-14 | `npm run catalogue:live` |
| B15 | locally-verified against a disposable Navidrome 0.65.0 container: search, decoded playback, 206 ranges, no credentials in the browser | `npm run subsonic`, `m3/subsonic.log` |
| B17 | locally-verified: −6.1 and −29.0 LUFS fixtures play at −18.0 LUFS (sine calibration, test tones only) | `npm run loudness`, `m5/loudness.json` |
| B20 | locally-verified: Commons off → 0 requests to wikimedia.org | `tests/catalogue.js` |
| B16, B19 | planned | — |

## Next executable task

1. When the paced Commons sample (run 2, `docs/catalogue/evidence/sample-commons.log`) finishes, record its failure rate in `coverage.md`.
2. B16 gapless playback: hand over between two media elements on the same graph, then measure the boundary gap with a split continuous tone.
3. P2-M3 entity tables (artist, release, recording, credit) as a new migration, with B19 (upgrade from a 0.1.0 data directory and roll back).
4. P2-9 design direction, then P2-10 Windows installer.

## Owner decisions pending

- **Jamendo client ID** (needed to close P2-M2 with three sources): register at devportal.jamendo.com and set `JAMENDO_CLIENT_ID` on the server. Alternatively, read https://audius.co/legal/api-terms in a browser and say whether it allows third-party streaming.
- Read the live Internet Archive terms at archive.org/about/terms.php and confirm (evidence so far is a 2024 snapshot).
- Starter size budget: 80 MB is proposed.
- Approve the provisional MIT licence and its copyright line. Choose a private security contact.
- The location of your music folder, and whether an Android device is available.
- The listening session: `docs/phase2/listener-acceptance.md`.
