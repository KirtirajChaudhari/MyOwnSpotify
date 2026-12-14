# Changelog

This file follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Phase 2 (in progress)

- Real starter collection: CC0, CC BY and CC BY-SA recordings by real artists with checksums and rights records. The synthesised tones became developer samples, off by default.
- Open catalogue search across Wikimedia Commons and the Internet Archive netlabels, with source badges, a degraded state per source, and per-source switches. Jamendo is available with the operator's own key.
- Attribution on every external track and in the library export. Rights are rechecked when a track starts.
- Artist pages with MusicBrainz discographies and attributed Wikipedia extracts. Releases that cannot be played here say why.
- Keep playing when the queue ends. Import of playlists and history from another service's data export, with a match report.
- Artist splitting with protected names, and repair of mis-decoded Devanagari tags.

### Added

- First development preview, version 0.1.0. Nothing has been released or published.
- Web player with demo session, local file import, queue, search, playlists, likes, equalizer, offline downloads, timed lyrics, history and yearly recap.
- Self-hosted server with SQLite storage, one-time-code accounts, mounted-folder scanning, byte-range streaming, publishing, shared playlists, device handoff, listening rooms and a catalogue feed.
- Docker Compose deployment, a Windows Electron package and an Expo mobile client (JavaScript bundle only).
- Operations runbook, licence, third-party notices, contributor and security documents, and a CI workflow (not yet run on a hosted runner).
