# Contributing to Timbra

Thank you for helping. Timbra aims to stay small enough for one person to understand and run at home.

## Before you start

- Read `docs/status.md` to see what currently works, and `docs/architecture.md` for the main decisions.
- For a sizeable change, open an issue first so the approach can be agreed.
- Never add copyrighted recordings, lyrics, artwork or proprietary assets to the repository. Test media must be generated, as in `scripts/music.js` and the FFmpeg calls in `tests/`, or carry a verified free licence that is recorded in `THIRD_PARTY_NOTICES.md`.

## Set up

```sh
npm ci
npm run build
npm test
```

The browser tests (`npm run e2e`, `node tests/media.js`, `node tests/multi.js`) need Google Chrome and FFmpeg on `PATH`. Alternatively, set `BROWSER=chromium` after `npx playwright install chromium`.

On Windows PowerShell, set environment variables with `$env:NAME='value'` instead of `NAME=value` before a command.

## Making a change

1. Keep changes focused. Do one behaviour per pull request.
2. Put logic that the client, server and tests share in `shared/`.
3. Check authorisation on every new server route. Add a test with a second, unrelated user.
4. Never build shell commands from file names, tags or other user data.
5. Add or update a test that fails without your change. For playback, assert decoder or audio-graph evidence, not only button state. Keep the regression IDs (A01–A15) from the project brief in test names where they apply.
6. Run `npm test` and the relevant browser test before you push.
7. Update `docs/status.md` with what you verified and how. Record unverified work as unverified.

## Style

- ES modules and plain JavaScript. Preact for the web client.
- Dependencies are pinned exactly in `package.json` and locked in `package-lock.json`. Add a dependency only when a few lines of code cannot do the job. Check that its licence is compatible with MIT, and add it to `THIRD_PARTY_NOTICES.md`.
- Use clear, actionable user-facing messages, for example "Source unavailable. Retry or skip."
- Biome is installed (`npx biome lint server shared web`). Linting is not yet enforced in CI because existing findings are still being cleared. Do not add new findings.

## Commits and pull requests

- Write commit messages in the imperative, for example "Add range test for suffix requests".
- Fill in the pull request template, including which checks you ran and on which platform.
- By contributing, you agree that your contribution is licensed under the project licence (MIT).

## Code of conduct

Participation is governed by [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
