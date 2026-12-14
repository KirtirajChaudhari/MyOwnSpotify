# Release checklist

Follow these steps for every tagged release. Only call a build "release" when every applicable box is ticked. Otherwise call it a preview.

## Before tagging

- [ ] `docs/status.md` lists every requirement with its current state and evidence. No item marked verified relies on a mock.
- [ ] The owner has confirmed the licence choice and the copyright line in `LICENSE`.
- [ ] `SECURITY.md` and `CODE_OF_CONDUCT.md` name a real private contact.
- [ ] `THIRD_PARTY_NOTICES.md` matches the dependency inventory. Run the command at the end of that file.
- [ ] `npm audit --omit=dev` has been reviewed and its findings recorded.
- [ ] No secrets, test identities, private media or `.data/` content is tracked: `git ls-files` and `git grep -nE "BEGIN .*PRIVATE|secret="`.
- [ ] `CHANGELOG.md` has a dated section for the version. The version in `package.json` and `mobile/app.json` matches.

## Verification

- [ ] From a clean clone: `npm ci && npm start`, then `/health` returns `{"ok":true}` and **Try the demo** plays.
- [ ] `npm test`, `npm run e2e`, `node tests/media.js` and `node tests/multi.js` pass. Record the platform and browser version.
- [ ] CI is green on all matrix jobs for the release commit, with no skipped job counted as a pass.
- [ ] Docker: `docker compose up -d --build` becomes healthy. Backup, restore into a disposable instance and sign-in all work (see `docs/operations.md`).
- [ ] The desktop package launches on each OS it is offered for, imports a folder and plays audio.
- [ ] The mobile build installs on a physical Android and iOS device. Background playback, lock-screen controls and interruptions have been checked.
- [ ] Manual checks have been done: keyboard-only navigation, a screen reader pass, 200% text, reduced motion, and a listening test across track changes and the equalizer.

## Artefacts

- [ ] Every artefact has a SHA-256 checksum file and the dependency inventory beside it.
- [ ] Unsigned builds are labelled `-unsigned`. Signing happens only in a protected workflow that holds the signing secrets, never for pull requests.
- [ ] Builds are reproducible: rebuilding the tag from a clean checkout gives the same web bundle hash (`dist/app.js`).

## Publishing

This needs explicit approval from the owner. Do not publish packages, push tags, submit to app stores or expose a server without that approval.
