# Timbra status · 2026-12-14

Development preview 0.1.0, now in Phase 2. This file is a log of observations. If it disagrees with observed behaviour, trust the behaviour and correct this file.

Status words follow brief Section 5: planned · implemented/unverified · locally-verified · live-verified · device-verified · listener-verified · failing · blocked. Claims from 0.1.0 that were not rerun are marked **unverified (0.1.0 claim)**.

Environment: Windows 11 10.0.26300, Node 22.15.0, npm 11.19, Chrome 159.0.8154.58, FFmpeg 8.1.2, Docker 29.4.2. There is no Android SDK, Xcode or physical mobile device. Baseline logs are in `docs/phase2/evidence/baseline/`. The audit is in `docs/phase2/audit.md`.

**Highest Phase 2 milestone verified in sequence: P2-M0.** Highest original milestone verified in sequence: M1.

## Phase 2 milestones

| Milestone | State | Evidence or blocker |
| --- | --- | --- |
| P2-M0 audit and baseline | locally-verified | `docs/phase2/audit.md`, baseline logs, local tag `phase2-baseline` |
| P2-M1 research and provider evaluation | implemented/unverified: repository metadata measured; architecture notes not verified in code | `docs/research/competitive-analysis.md`, `docs/catalogue/sources.md`, `docs/decisions/0001`, `0002` |
| P2-M2 real catalogue live | in progress. 2 of 3 required full-track sources live; the third (Jamendo) needs the owner's client ID | `server/providers.js`, `scripts/starter.js`, `tests/catalogue.js`, `docs/catalogue/evidence/` |
| P2-M3 to P2-M8 | planned | — |

## Listener criteria

| ID | Criterion | State | Evidence or gap |
| --- | --- | --- | --- |
| L1 | Windows install to first sound in ≤ 5 min without a terminal | failing | No installer. The unpacked Electron folder runs. Not timed on a clean machine. |
| L2 | First run online shows real artists, and real music plays within two clicks | failing | Home shows only synthetic demos (`screens/home-1440.png`) |
| L3 | First run offline plays real starter recordings | failing | No real starter set exists |
| L4 | A library of 1,000+ files looks complete | planned | Scanner has no artist splitting, folder art or mojibake handling |
| L5 | Partial, misspelt or romanised search | failing | Accent folding and a one-edit typo match only. No transliteration. |
| L6 | Artist page with sourced bio and discography | failing | Lists local tracks only. Its button reads "Play release". |
| L7 | Discovery shelves of real content | failing | One shelf of synthetic releases |
| L8 | Like, save, follow, playlists and import from another service | implemented/unverified | Like, follow and playlists work locally. No import from other services. |
| L9 | Playback continues after the queue ends | planned | Queue stops at its end |
| L10 | Trust: no dead buttons and no invented numbers | failing | Developer telemetry and jargon in Settings and Now Playing (audit "Misleading") |

## Platforms

| Target | State | Evidence |
| --- | --- | --- |
| Web, Chrome on Windows | locally-verified for playback mechanics with synthetic and local files | `verify.log` |
| Self-hosted server and Docker | locally-verified: build, health, backup and restore into a clean container | `docker-*.log`, `container-restore.log` |
| Windows desktop (Electron, unpacked, unsigned) | locally-verified smoke test: 44.65 s decoded, nonzero PCM | `desktop-smoke.log` |
| Linux desktop | unverified (0.1.0 claim). It ran with the Chromium sandbox disabled. | — |
| macOS desktop and iOS | blocked: needs a macOS host | — |
| Android | JavaScript bundle locally-verified. Native build blocked: no Android SDK. | `mobile-bundle.log` |

## Original regression cases (rerun 2026-12-14 unless marked)

| Case | State | Where |
| --- | --- | --- |
| A01 | locally-verified, synthetic demo only. The Phase 2 definition (a real starter track) is failing. | `tests/browser.js` |
| A02 to A14 | locally-verified | `verify.log`, `container-restore.log` |
| A15 | blocked: needs a native device | — |

Measured on loopback (`verify.log`): transfer gap 78 ms; position error 0.13 s; room drift 0.07 s; search p95 16.4 ms at 10k synthetic rows; first signal p95 19.8 ms; seek p95 5.2 ms.

Recommendations: on 120 synthetic items, the baseline scored recall 0.104 against 0 for TF-IDF, so the baseline stays active. These results say nothing about real listening quality.

These 0.1.0 items were not rerun and stay **unverified (0.1.0 claim)**: the Linux smoke test, the `package.py` and `clean_check.py` archives, and `npm run live`.

## Next executable task

Start P2-1 and P2-2. Evaluate the terms of the full-track open sources, write `docs/catalogue/sources.md`, and get one real recording by a real artist from a live open source playing on Home with attribution and a decoded-audio test.

## Owner decisions pending

- Approve the provisional MIT licence and its copyright line.
- Choose a private security contact.
- Optional keys you register yourself, such as a Jamendo client ID.
- The location of your music folder.
- Whether an Android device is available.
