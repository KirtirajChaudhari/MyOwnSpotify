# Verification record · 14 December 2026

This preview was tested locally. A passing build workflow requires an actual runner result. No signing, upload, publication, store review or human listening test was performed.

## Reproduce

Use Node 22.15+, npm, Chrome, FFmpeg on PATH and Python 3.10+ for archives. In the repository root run `npm ci` and `npm run verify`. The script builds minified JS, checks formatting and error-level lint, type-checks shared modules and selected server modules, runs Node tests, then runs six browser suites and synthetic evaluation. Root and mobile use distinct lockfiles. Run `npm audit` in each. `npm run live` separately fetches one permitted recording. Inspect it with `ffmpeg -i artifacts/live.ogg -af volumedetect -f null -`. This is an opt-in network check.

| Case | Where to look | Scope |
| --- | --- | --- |
| A01 | tests/browser.js | Search, open release, nonzero graph signal and advancing time, seek, save, restore, Unicode MP3 tags, deny external page requests |
| A02 | tests/core.test.js | Duplicate identity, manual slots, repeat and 800 queue edits |
| A03 | tests/media.js, web/player.js | Rapid selection and active URL. Each decoder callback checks generation. Artificially delayed callbacks still need adversarial coverage. |
| A04–A06 | tests/server.test.js, tests/publishing.js, tests/migration.test.js | Real HTTP full, partial, suffix and 416, mounted scan and move, corrupt file, sessions, two databases and restricted reads |
| A07 | tests/privacy.test.js | Unsupported offline operation denied before fetch |
| A08 | tests/recovery.js | Pause during held fetch, relaunch, restart download, stop server, close browser, start offline profile, probe decoded signal after seek and save a playlist |
| A09–A11 | tests/multi.js, tests/server.test.js, tests/transfers.test.js | Loopback handoff, no file transfer, late join, guest removal, permission failure, conflicting revision and idempotent replay. No real WAN guarantees. |
| A12–A13 | tests/recovery.js, tests/privacy.test.js | No saved private event, synthetic totals, single aborted remote request, local recovery |
| A14 | tests/server.test.js, scripts/clean_check.py | VACUUM INTO snapshot, reopen elsewhere, reference order, permissions, separate clean service startup |
| A15 | Native runners and physical devices required | Open on every native target |

## Local measurements

Windows 11 build 26300, Ryzen 5 5600H, 16 GiB RAM, Chrome 159.0.8154.58 headless on loopback. No network shaping. These samples use a locally built minified app and warm filesystem. The budgets were recorded in architecture.md. Re-run `npm run quality` to regenerate artifacts/quality.json. Results vary with scheduler, audio buffer and cache state.

| Measured operation | Trials | Median | p95 |
| --- | ---: | ---: | ---: |
| In-process search over 10,000 synthetic rows | 25 | 15.36 ms | 22.05 ms |
| Warm demo click to nonzero signal at Web Audio output connection | 10 | 22.3 ms | 30.0 ms |
| Seek to 13 s until media element seeked | 10 | 6.7 ms | 13.6 ms |

Search excludes the 120 ms debounce and rendering. Seek completion does not measure acoustic recovery. The analyser taps the graph immediately before the output device. Browser autoplay was unlocked by a Playwright click before timed runs. The initial programmatic-only trial timed out. The six codec fixtures are four-second conversions of the same original demo. The two-tone probe uses 60 and 1400 Hz sine waves at 48 kHz. Headroom was tested on this signal only. Longer stress tests, import scaling, memory growth, slow network tails and real hardware latency are open.

`npm run quality` checks page overflow at 320, 390, 820 and 1440 px widths and runs axe on Home, Now Playing, Queue, Settings, Add and Library at 390 and 1440. It uses reduced motion. Reviewed home captures are in this directory. Manual keyboard, screen reader, contrast, enlarged text, long RTL labels and landscape coverage remain incomplete.

## Packaging

Run `npm run desktop` on the target host. In mobile run `npm ci` then `npm run bundle`. Return to the root for `node scripts/inventory.js`, `python scripts/package.py` and `python scripts/clean_check.py`. The last command extracts the source archive in a temporary tree, installs the lockfile, compares generated files, reruns Node and browser journey tests and verifies a CLI backup. ZIP metadata timestamps are fixed. Cross-OS native byte reproducibility remains unverified. Do not publish these archives. Inspect licenses, transitive inventory, checksums, ignored files and the release checklist before any distribution.
