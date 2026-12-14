# Comparative research · 2026-12-14

Maintenance signals below were **measured** on 2026-12-14 through the GitHub REST API (`gh api repos/…`) and the GitLab API (Funkwhale). "Head" is the newest commit on the default branch at that time.

**Scope of inspection.** Only repository metadata was inspected this session. The architecture notes come from each project's public documentation and the authors' prior knowledge of these projects. No source code was read or copied in this pass, so they are marked *unverified in code*. REA was not run against these projects in Phase 2. The Phase 1 REA run is recorded in `docs/research.md`.

| Project | Repository | Licence | Latest release | Head | Stars / open issues |
| --- | --- | --- | --- | --- | --- |
| Navidrome | github.com/navidrome/navidrome | GPL-3.0 | v0.65.0 (2026-11-29) | 04b3139146 (2026-12-14) | 25,344 / 230 |
| Jellyfin | github.com/jellyfin/jellyfin | GPL-2.0 | v12.4 (2026-10-26) | 645b8138e9 (2026-12-11) | 60,490 / 1,052 |
| Funkwhale | dev.funkwhale.audio/funkwhale/funkwhale | AGPL-3.0 (per project docs) | 2.0.13 (2026-11-01) | last activity 2026-12-14 | GitLab: 12 stars |
| Music Assistant | github.com/music-assistant/server | Apache-2.0 | 2.10.16 (2026-12-10) | 2f23e678dc (2026-12-14) | 3,456 / 83 |
| Audiobookshelf | github.com/advplyr/audiobookshelf | GPL-3.0 | v2.39.0 (2026-12-13) | c6eb354686 (2026-12-13) | 15,328 / 1,351 |
| Strawberry | github.com/strawberrymusicplayer/strawberry | GPL-3.0 | 1.2.31 (2026-10-02) | 4850f09f91 (2026-12-13) | 4,141 / 38 |
| Picard | github.com/metabrainz/picard | GPL-2.0 | release-3.0.6 (2026-12-01) | 8ce9182ae2 (2026-12-14) | 5,445 / 19 |
| ListenBrainz | github.com/metabrainz/listenbrainz-server | GPL-2.0 | v-2026-12-10.0 | 59b26cd694 (2026-12-11) | 1,113 / 120 |
| beets | github.com/beetbox/beets | MIT | v2.15.0 (2026-12-06) | 53172a1e2b (2026-12-11) | 16,081 / 697 |
| OpenSubsonic spec | github.com/opensubsonic/opensubsonic.github.io | Apache-2.0 | no releases | c980eb6410 (2026-12-11) | 263 / 32 |
| Feishin | github.com/jeffvli/feishin | GPL-3.0 | v1.17.0 (2026-09-15) | 6945af695f (2026-12-10) | 10,668 / 388 |

**Licence rule.** Timbra is MIT (provisional). Navidrome, Jellyfin, Funkwhale, Audiobookshelf, Strawberry, Picard, ListenBrainz and Feishin are GPL or AGPL, so **no code** from them may enter Timbra. Ideas only. beets (MIT), Music Assistant (Apache-2.0) and the OpenSubsonic spec (Apache-2.0) are compatible, but nothing has been adapted from them either.

## Lessons for Timbra (concept level, unverified in code)

| Project | Concept to adopt | Avoid |
| --- | --- | --- |
| Navidrome | Store multi-valued artist tags and a separate album-artist role instead of splitting strings. Incremental scans keyed on file modification time. Expose the Subsonic API so existing clients work. | Making the scanner the only source of truth for user-edited metadata. |
| Jellyfin | Keep server and client strictly separate behind one API. Transcode only when the client cannot direct-play. | Transcoding as a default path. Large generic media abstractions for a music-only app. |
| Funkwhale | Libraries with explicit visibility (private, instance, public). Per-pod moderation and reporting. | Federation before there are users to federate with. |
| Music Assistant | Each provider declares its capabilities, and a failure is isolated per provider. Timbra's `server/providers.js` follows this (decision 0001). | Hiding a provider's failure. Timbra shows a "not responding" note per source. |
| Audiobookshelf | A first-run owner setup in the browser, with no command line. Progress sync per user and device. | — |
| Strawberry | Gapless playback and ReplayGain as first-class features. An honest output-path display. | Claiming bit-perfect output through a processed graph. |
| MusicBrainz / Picard | Separate identities for artist, release group, release, recording and work. Credits with roles. Aliases with script and locale. | Merging recordings by title. |
| ListenBrainz | Open, user-exportable listening history, and recommendations tested against public dumps. | Sending listens anywhere without explicit consent. |
| beets | A plug-in tagging pipeline. Configurable artist separators. | — |
| Spotify, Apple Music (public documentation and ordinary use only) | Content-first layouts, Play Next, and a queue the listener can inspect. | Copying layouts, palettes, wording or branding. |

## Decisions taken from this research

- 0001 (provider registry): capability and failure isolation per provider, as in Music Assistant.
- Planned for P2-3: an entity model following MusicBrainz identities, and configurable artist separators with a protected list, as in beets and Navidrome. A decision record will be written when that is built.
- Planned for P2-11: an in-app first-owner wizard, as in Audiobookshelf.
