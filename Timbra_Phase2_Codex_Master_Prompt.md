# Timbra Phase 2 | Codex master prompt: turn a working player into a real music platform

## 0. How to read this brief

Read this document from start to finish before you change any code.

This brief continues development in the existing Timbra repository. It does not start a new project. Timbra 0.1.0 already exists, and some of its reported capabilities may be real while others may not be.

**Order of authority**

1. The rights and legality boundaries in Section 3. Nothing overrides them.
2. This Phase 2 brief.
3. The original master brief, `Open_Music_Codex_Master_Prompt.md`, if it is in the repository. It still governs anything this brief does not change.
4. `docs/status.md`, which records what was observed. It is a log and does not decide what is true. If status.md disagrees with what you observe, trust the observed behaviour and correct status.md.

**Defaults.** The numbers, tools, candidate providers, file paths and thresholds below are proposed defaults unless they are marked **REQUIRED**. You may substitute one when evidence supports a better choice. Record each meaningful deviation once in `docs/decisions/`.

**Terms.** MUST and REQUIRED mean the work is not done without it. SHOULD means do it unless you record a good reason not to. MAY means optional.

**Environment.** The owner develops on Windows. Provide PowerShell commands, and also POSIX commands wherever the two differ. Use the repository path the working directory actually shows. The previous phase reported `D:\Codes\Personal\OpenSource--Spotify`.

---

## 1. Situation

### 1.1 What the previous phase reported (treat these as claims to re-verify)

- The product is named **Timbra 0.1.0**. It runs with Node.js 22.15 or newer, using `npm ci` and `npm start`, and serves `http://127.0.0.1:4173`. Server data lives in `.data/`. Browser imports and downloads stay in device storage.
- The docs are `docs/status.md`, `docs/research.md`, `docs/architecture.md`, `docs/verification.md`, `docs/operations.md` and a README.
- The reported results were: 10 automated Node tests and six browser suites passing; decoded audio in MP3, FLAC, WAV, AAC/M4A, Ogg Vorbis and Opus; offline playback after a browser restart with the server stopped; EQ frequency response; timed lyrics; seeking; multi-user permissions; collaborative playlists; handoff; listening rooms; Docker build, health checks, backup and restore; release archives with SHA-256 checksums.
- The reported platforms were: web verified in Chrome on Windows; an unsigned Windows package; a Linux package, smoke-tested in a container with the Chromium sandbox disabled; macOS prepared but not built; Android with a JavaScript bundle and native prebuild only; iOS with a JavaScript bundle only.
- The learned recommendation model scored below the baseline, so the baseline is active.
- **M1 is the highest milestone fully verified in sequence.** Later milestones were described as implemented with outstanding requirements.
- **Content:** the default demo plays original, locally synthesised excerpts. There is one real recording, Leechfoot's CC0 guitar solo from Wikimedia Commons, found under *Add my music → Add open recording*. The Jamendo connector is disabled because its terms were not verified.

### 1.2 What the owner experienced

The owner opened the running app and reported: *"There is no real artist, no real song."* Their instruction for this phase: *"Let's make it a real working product, not just any other side-quest resume project."*

### 1.3 Diagnosis

Phase 1 produced a technically capable **music player**. The owner wants a **music platform**. Someone who opens a player with nothing in it has no reason to come back, however many tests pass. Phase 1 was steered by engineering checkboxes. Phase 2 is steered by the listener's experience with real music, and it keeps Phase 1's discipline about evidence.

Phase 2 puts content availability, discovery, the real listening experience and product quality first. Every other piece of work supports those.

---

## 2. Objective and acceptance criterion

### 2.1 The central question (REQUIRED)

> Can an ordinary listener install Timbra, discover real artists, search for available music, play complete recordings, build a personal library and genuinely enjoy using the application without requiring technical knowledge?

Until the answer is a verified yes, the product is incomplete, however many automated tests pass.

### 2.2 Measurable listener criteria

Turn the question into these criteria. Track each as its own row in `docs/status.md`.

| ID | Criterion | How to verify |
| --- | --- | --- |
| L1 | **Install.** On Windows, a non-technical person goes from download to first sound in ≤ 5 minutes, without a terminal. Server operators get a separate Docker path. | Clean-machine or clean-VM install script, timed, with screenshots |
| L2 | **First run online.** The first screen shows real, named artists with real artwork. A complete real recording starts within two clicks of first launch. No synthetic content is visible. | E2E test with decoded-audio check, plus screenshots |
| L3 | **First run offline.** The app shows an honest offline state. A bundled set of real starter recordings plays. The *Add my music* path is obvious. | E2E test with external network disabled |
| L4 | **Own music.** After pointing at a folder of 1,000+ files, the library looks complete: correct albums, correct artist splitting, artwork, and correctly rendered Devanagari and Latin names. | Scanner integration test with a generated fixture library, plus an owner check on a real collection |
| L5 | **Search.** A listener finds a known track or artist from a partial, misspelt or romanised query. | Relevance test set (Section 4, P2-5) |
| L6 | **Artist page.** A real artist has a licensed image or a clean placeholder, a sourced bio, a discography, and a clear split between what can and cannot be played here, with the reason. | E2E test and screenshots |
| L7 | **Discovery.** Home shows several distinct shelves of real, playable content. They change with listening. No statistic is fabricated. | E2E test plus an automated audit of the shelf rules |
| L8 | **Library building.** A listener can like, save an album, follow an artist, create playlists, and import playlists from another service's data export, with a match report. | E2E test |
| L9 | **Keeps playing.** When an album or queue ends, playback can continue with relevant, real, playable tracks. | E2E test |
| L10 | **Trust.** Every unavailable item explains why. No button leads nowhere. No number is invented. | Automated dead-control and copy audit, plus manual review |

You cannot verify "genuinely enjoy" yourself. Only the owner's recorded session (P2-12) can set the status **listener-verified**.

---

## 3. Rights, legality and an honest catalogue strategy (REQUIRED; this section overrides everything else)

### 3.1 Never do any of the following

- Download, extract, rip, proxy or re-stream audio from YouTube, YouTube Music, Spotify, JioSaavn, Gaana, Wynk, Apple Music, Amazon Music, SoundCloud, or any service whose terms do not grant that use. This covers yt-dlp, youtube-dl, NewPipe-style extractors, librespot-style clients, unofficial or reverse-engineered APIs, and browser automation.
- Use leaked or unofficial API keys, private endpoints, scraped tokens or session cookies.
- Index or link to piracy sites, torrent trackers, file lockers or "free MP3 download" sites, and do not integrate tools built mainly to acquire music from those sources.
- Get around DRM, geographic restrictions, rate limits or preview-length limits.
- Scrape lyrics, biographies or artwork from sources that do not license them for this use.
- Put copyrighted commercial audio in the repository, fixtures, test logs, screenshots or release packages, even "just for testing".
- Use any provider's API data in ways its developer terms prohibit, such as caching beyond permitted limits or training ML models where the terms forbid it. Check the current terms before you use the data.

Some shortcut on this list might make mainstream songs play. Do not build it, and do not offer it as an "optional plugin" or "community extension" either. Record it as rejected in `docs/decisions/` and give the reason.

### 3.2 The honest strategy

Mainstream commercial recordings, including Bollywood, Hindi, Marathi and international chart music, cannot lawfully be streamed in full by a free open-source app without a licence. The app becomes genuinely useful for real music through the routes below. Explain them in plain language in the README and in the app under *Where does the music come from?*

| Listener need | Lawful route | What the listener gets |
| --- | --- | --- |
| Mainstream music they already own | Personal files, and their own self-hosted server (Subsonic/OpenSubsonic, Jellyfin) | Full playback with rich metadata. **This is the main way to hear mainstream music in Timbra, so it must be excellent.** |
| Discovering mainstream artists | Open metadata: MusicBrainz, Cover Art Archive, Wikidata, Wikipedia (with attribution) | Real artist pages, discographies and relationships, with an honest "Not available here" state and optional links to official listening services (link-out only) |
| Short previews of mainstream songs | Official preview APIs **only if** their current terms permit this use (candidates: iTunes Search API, Deezer API) | Clearly labelled 30-second previews. **Off by default** until the terms are verified and recorded |
| Full mainstream streaming | Only through a formal provider agreement, or an official SDK whose terms allow third-party clients using the user's own account | A documented extension point that is disabled by default. No implementation without verified terms |
| Independent, regional and open music | Openly licensed catalogues and platforms whose terms allow third-party streaming (see P2-2) | Full playback within the licence and terms, with attribution |
| Their listening history and playlists from other services | The user's own data export files and official APIs used within their terms | History and playlists matched against what is playable, with an honest report of what is unmatched |

### 3.3 Rights records (REQUIRED)

For every source, and for every recording where the licence is set per item, store:

- licence identifier and canonical licence URL
- source URL and retrieval date
- terms URL and the version or date you checked
- permitted operations, each recorded separately: stream, cache, offline download, redistribute in packages, transform or transcode, display artwork, display lyrics
- the exact attribution text required
- territory limits, an expiry or recheck date, and the path to your evidence

If a right is unknown, disable that operation and keep the others working. Show licence and attribution in the UI, for example: *"CC BY 4.0 · Artist Name · via Source"*.

**Bundling policy (proposed default).** Bundle only CC0, CC BY or CC BY-SA recordings in distributed packages and starter sets. NonCommercial and NoDerivatives material may stream from a provider whose terms allow it, but keep it out of distributed packages, because downstream redistributors of an open-source package may be commercial.

---

## 4. Workstreams

Work in this order unless a real dependency requires another. P2-0 comes first. Treat P2-2 as the most important gate: give it priority until the owner can open Timbra and play real songs by real artists.

### P2-0 | Resume and trust audit (do this first)

The owner's experience did not match the previous completion report. Re-establish the truth before you build on it.

1. Read this brief, the original brief, `docs/status.md` and every doc in `docs/`. Inspect `git status` and the log. Preserve uncommitted work: if anything is uncommitted, record it and commit it on a separate branch, or set it aside without discarding it.
2. Run `npm ci`, the full test suite, every browser suite and the Docker build. Save the logs under `docs/phase2/evidence/baseline/`.
3. Go through every row of `status.md`. Re-run its evidence, or mark it **unverified (0.1.0 claim)**. Check that each feature claimed as verified (handoff, rooms, collaborative playlists, offline, EQ) can actually be reached from the UI, and is not only exercised by tests.
4. Use the app as a first-time listener for 15 minutes and capture screenshots of every screen you see. List the dead ends, confusing copy, developer jargon in the UI, fake-looking content and broken flows.
5. Assess code health: module size and coupling, test gaps, dependency vulnerabilities, licence compatibility, and the licence Timbra currently declares.
6. Write `docs/phase2/audit.md` with four lists (works, broken, stubbed, misleading) and a **Keep / Refactor / Replace** table. Each row gives the component, the evidence, the decision and the reason. Replace a component only when it:
   - blocks a multi-provider catalogue, or
   - blocks a library of 50,000+ tracks, or
   - blocks the native clients, or
   - has a security flaw that cannot be fixed in place, or
   - is unmaintainable at its current quality.

   Otherwise, keep it or refactor it.
7. Create a local Git tag, `phase2-baseline`. Do not push it.

**Exit:** the audit document, a corrected `status.md` and saved baseline logs.

### P2-1 | Comparative engineering research

Study existing projects to learn concepts, architecture and lessons. Do not copy them.

**Reference projects.** Check each one's current state yourself; do not rely on memory.

| Project | Question it should answer for Timbra |
| --- | --- |
| Navidrome | Library scanning at scale, handling edge-case tags, modelling multiple artists, Subsonic API compatibility |
| Jellyfin | Media indexing, server and client separation, transcoding policy |
| Funkwhale | Federation, per-pod rights, publishing by artists |
| Music Assistant | How a multi-provider plugin architecture handles capabilities and failure |
| Audiobookshelf | Media management, progress sync, self-hosting user experience |
| Strawberry | Desktop playback quality, gapless playback, ReplayGain, output handling |
| MusicBrainz (and Picard) | Identity of artists, releases, recordings and works; credits and roles; aliases and scripts |
| ListenBrainz | Open listening history, recommendation approaches, open data dumps |
| Spotify | Listening and discovery workflows, studied **only** through public documentation and ordinary visible use |
| Apple Music | Interface and listening experience, studied **only** through public documentation and ordinary visible use |

Optional additions: beets (tagging pipeline), OpenSubsonic (API specification), Feishin or another open-source Subsonic client (client patterns).

**For each project, record:** repository URL; the commit, tag or version you inspected and the date; its licence; maintenance signals you **measured** (latest release date, recent commit activity, issue response), not guessed; an architecture summary; data-model notes; what to adopt as a concept; what to avoid; and evidence links.

**Licence rule.** Learning ideas is fine. Do not copy code from GPL or AGPL projects into Timbra unless Timbra's licence is compatible and you keep the attribution. Record any snippet you adapt from any source.

**REA.** Use REA (https://github.com/morluto/rea) only on targets you are authorised to analyse: Timbra itself and open-source reference players. Record the revision you used. If REA is unavailable, record the actual limitation and continue without it. Never claim a tool ran when it did not.

**Proprietary services.** For Spotify and Apple Music, use public documentation and ordinary use only. Do not copy layouts, branding, palettes or copy text.

**Timebox.** Spend about one working session before changing the architecture. Then continue research alongside each workstream.

**Deliverables:** `docs/research/competitive-analysis.md`, plus a decision record in `docs/decisions/` for each conclusion that changes the design.

### P2-2 | Catalogue sourcing and provider evaluation (most important gate)

**Candidate sources.** Assume none of these is currently available or permitted until you have checked its present documentation and terms.

- **Full-track open sources:** Jamendo API, Audius API, Internet Archive (netlabel collections, the Live Music Archive, 78rpm digitisation projects; rights vary per item), Wikimedia Commons audio, Musopen, ccMixter, Funkwhale pods (terms vary per pod), Free Music Archive (check whether any API or dataset still exists), Openverse audio (an aggregator; check what it returns).
- **Link-out only unless you verify otherwise:** Bandcamp and the official sites of commercial services.
- **Metadata and artwork:** MusicBrainz, Cover Art Archive, Wikidata, Wikipedia extracts (attribution required), Wikimedia Commons images (licence per file), AcoustID (an application key is required, and fingerprints are sent to it, which must be disclosed).
- **Previews (optional, off by default):** iTunes Search API, Deezer API.
- **Lyrics:** user-provided files. Evaluate LRCLIB and similar databases for display rights. Keep them disabled unless permission to display is established. Never scrape or fabricate lyrics.

**Evaluate each provider on:** access model (no key, free key or paid); terms URL and date; permitted operations; attribution requirements; rate limits; catalogue size and language coverage, **measured by sampling**; audio formats and quality; API stability and maintenance; what user data the provider receives; territory restrictions.

Decide one of: *enable*, *enable with owner configuration* (for example the owner's own API key), *link-out only*, or *reject*. Record the decision in `docs/catalogue/sources.md`.

**Minimum outcome (proposed default):**

- At least **three** independent full-track sources are enabled and **live-verified** when network access allows. For each source, play 25 randomly sampled tracks end to end with a decoded-audio check, and record the failure rate.
- `docs/catalogue/coverage.md` reports playable recordings per source, language and genre, and how each count was measured. Report Hindi, Marathi and other Indian languages explicitly, **including zeros**. Never round up or estimate without saying so.
- If a source needs a key, such as a Jamendo client ID, the owner obtains their own key and enters it through configuration and a settings screen. Never commit keys. Test with recorded fixtures, and keep live verification as a separate, dated record.

**Starter shelf (REQUIRED).** Ship a curated set of **real** recordings by **real** artists, each with a licence verified for redistribution under the Section 3.3 policy, plus artwork and attribution. Proposed default: 20–40 tracks, at least 10 artists and at least 3 languages where licensed material exists, within an agreed size budget [STARTER SIZE LIMIT MB]. Deliver it through a checksummed fetch script at setup time or inside release packages. Do not commit large audio to Git. Manifest: `docs/catalogue/starter-manifest.json`. Label curated collections honestly, for example *"Curated by Timbra contributors"*, and never present them as charts or as popular.

**Synthetic content removal (REQUIRED).**

- Move the synthesised excerpts into test fixtures, behind a *Developer samples* setting that is off by default.
- They must never appear in Home, Search, recommendations, statistics or recaps for normal use.
- On existing installs, flag synthetic items and hide them without deleting the user's data.
- Keep the Leechfoot recording in the starter shelf only if its licence evidence holds up.

### P2-3 | Catalogue model and metadata enrichment

**Entities.** Artist, release group, release, recording, work (the composition), release track, playable source variant, and credit with role. Recordings and their sources are separate: one recording can have several sources.

**Indian film music (REQUIRED modelling).**

- A soundtrack album is a release.
- Credits carry roles: composer or music director, lyricist, performer or playback singer, featured artist, remixer, and others.
- Link the film as a related work rather than as an artist.
- A search for a composer must find the songs they composed even when the file's artist tag lists only the singers.

**Names and scripts.**

- Store the native script, a Latin transliteration and known aliases for each artist and title. Let the user choose a display preference.
- Never split artist names naively on hyphens, ampersands or commas. Keep a protected list and use MusicBrainz identities, so that names such as "Shankar–Ehsaan–Loy" and "Vishal–Shekhar" stay one artist.
- Make the separators configurable, and test them with fixtures.

**Entity resolution.**

- Use MusicBrainz IDs from tags when they are present.
- Offer opt-in AcoustID fingerprint lookup and disclose what it sends.
- Keep a confidence score, let the user correct matches in the UI, and never merge recordings on title alone.
- Follow MusicBrainz rate limits and User-Agent requirements as currently documented. Cache responses with a TTL.

**Provenance.** Every displayed external fact, such as a bio, image, release date or relationship, carries its source and retrieval date. Never invent a bio, popularity figure, play count, follower count or date.

**Artist pages.**

- Image: a licensed image, or a generated monogram. Never random stock photography.
- Bio: a short excerpt with attribution and a link to the source.
- Discography: grouped by type, with an availability badge on each release:
  - *Playable · source*
  - *Preview*
  - *In your library*
  - *Not available here*, with the reason and, optionally, official links

### P2-4 | Personal libraries, self-hosted servers and bringing your history

**Local library.**

- The desktop app offers a folder picker, watched folders and incremental rescans.
- The server offers read-only mounts.
- Scale target (proposed): scan **50,000 tracks**, and report throughput and peak memory.

**Tag edge cases to handle and test:**

- ID3v2.3 versus v2.4 multi-value fields
- Devanagari text mis-decoded as Latin-1 (mojibake): detect it, then repair it or flag it, and never silently store garbled text
- missing album artist, compilations and "Various Artists"
- disc numbers
- embedded artwork and folder artwork
- duplicates, moved files, corrupt files and symlinks outside the approved root
- CUE sheets (optional)

**Owner's real collection.** The owner may point Timbra at their own music folder [OWNER MUSIC FOLDER] for acceptance checks. Treat it as read-only. Never copy, commit, upload or log its file paths or contents beyond aggregate counts.

**Self-hosted server connectors.** Implement a client adapter for Subsonic/OpenSubsonic servers (for example Navidrome or Gonic) and SHOULD implement one for Jellyfin music libraries, following their current official API documentation. Keep credentials on the server side and use token authentication where the protocol supports it. Test against disposable local server containers whose libraries contain only fixtures you are allowed to use.

**Optional decision.** Expose a Timbra endpoint compatible with OpenSubsonic, so that existing third-party mobile clients can connect. Record the decision. If you build it, test its conformance against the specification.

**Bring your history.**

- Import the user's own Spotify account data export (streaming history and playlists) and Last.fm or ListenBrainz history, through official exports or APIs used within their terms.
- Match the imports against recordings that are playable in Timbra.
- Report matched, ambiguous and unmatched items.
- Process everything locally and upload nothing.

### P2-5 | Global, multilingual search

**Federation.**

- Search the local index first, then query enabled providers in parallel with timeouts.
- Merge results and remove duplicates by identity, and show a source badge on each.
- Local results must stay usable when a provider is slow or down.

**Normalisation.**

- Unicode NFKC normalisation, case folding and diacritic folding.
- Devanagari variants such as nukta forms and anusvara versus chandrabindu.

**Transliteration matching (REQUIRED).**

- A romanised query must match a Devanagari title, and a Devanagari query must match a romanised one.
- Common romanisation variants must match too, for example "Rahman" and "Rehman".
- Use a maintained transliteration library with a compatible licence, or a tested mapping of your own.

**Search fields.** Title, artist names and aliases, credits (a composer search finds composed works), release, and film or soundtrack.

**Ranking.**

- Exact matches rank above prefix matches, which rank above fuzzy matches.
- Boost items that are playable here and items in the user's library.
- Group results as: *Top result · Songs · Artists · Albums · Playlists · Not playable here*.

**Relevance test set.** At least 100 queries with expected results, built from **authored** fixture metadata: invented Hindi, Marathi and English titles and names, plus metadata from the open sources you have enabled. Report MRR and Recall@5, track them in CI, and fail the build on regression.

**Latency budgets (proposed):** local results under 150 ms at p95 for a library of 50,000 tracks; the first provider results, or a degraded-state badge, within 1.5 s.

**Privacy.** Search queries must not leak private items through suggestions, counts or caches.

### P2-6 | Home, discovery, onboarding and radio

**Onboarding.**

- Ask for language preferences (Hindi, Marathi, English, other Indian languages, international, instrumental) and genres.
- Let the listener pick real artists from the catalogue that is actually available.
- Allow skipping, with a *Surprise me* option.
- Never offer a choice that leads to an empty result.

**Home shelves, all built from real data:**

- Continue listening
- Recently added to your library
- Because you played *X*
- New on open catalogues (from provider release dates)
- Regional and language shelves
- Curated collections, with provenance
- Rediscover your library
- From your server

**Shelf rules (REQUIRED):**

- Hide a shelf that has fewer than [N, proposed 6] playable items.
- On one screen, an item appears in no more than two shelves.
- Never fabricate counts.
- Show "Trending" only when it rests on real, attributed data from a source that publishes it, or on consented local instance data that meets a minimum-user threshold.

**Radio and autoplay.**

- Seed from a track or an artist.
- Use the recommendation pipeline.
- Continue after the queue ends, controlled by a setting.
- Every track it picks must be playable here.

**Similar artists.** Draw on MusicBrainz, Wikidata or ListenBrainz relations, or on content similarity, and label which source each came from.

### P2-7 | Recommendations, redone with real data

The Phase 1 learned model scored below its baseline. Find out why (data, features, evaluation design, or synthetic signals) and write the findings in `docs/ml/postmortem-0.1.md`.

**Evaluation.**

- Run offline evaluation on a public listening dataset whose licence permits it. ListenBrainz dumps are one candidate; check their licence and size.
- Also use consented local data where enough exists.
- Use a temporal holdout and fixed seeds.
- Metrics: Recall@K, NDCG@K, catalogue coverage, artist diversity, novelty, and **playable-here rate**, the share of recommendations a listener can actually play.

**Promotion.** Promote the learned model only if it beats the baseline on the agreed metrics under the agreed protocol. Otherwise keep the baseline and report both results honestly.

**Cold start and controls.**

- Cold start draws on onboarding choices and imported history.
- Provide short, truthful reasons for each recommendation, plus *dismiss*, *play less*, *reset* and *opt out*.
- Respect private sessions.
- Never send listening data to unauthorised services.

### P2-8 | Listening experience and audio quality

These features were optional in Phase 1 and are **REQUIRED** in Phase 2, because real albums depend on them:

- **Gapless playback** within albums. Verify it with crafted continuous test signals split across two files, and measure the silence or discontinuity at the boundary against a threshold.
- **Loudness normalisation.** Read ReplayGain tags, or analyse to EBU R128 in a background job, with track and album modes. Verify it against fixtures at measured LUFS levels.
- **Configurable crossfade**, off by default within albums.

**Keep and polish:**

- the multiband EQ
- an honest quality indicator showing the real source format and the playback path
- media session metadata with artwork
- the lyrics view
- queue management

Never imply that upsampling adds detail, or that a processed stream is bit-perfect.

### P2-9 | Product and interface design

1. Write `docs/design/direction.md`. It covers principles, the visual identity, type scale, colour and spacing tokens, motion rules and voice. The identity must be original and must not resemble Spotify or Apple Music in palette, layout or wording.
2. Put content first. Artwork, names and the main listening action lead every screen. Remove developer jargon from the UI: no "provider adapter", "source variant" or "M2". Write clear explanations for each reason an item is unavailable.
3. Typography: choose fonts with full Devanagari coverage under a compatible licence, and check their licences. Set line-height so vowel signs above and below the line never clip. Test mixed-script strings and right-to-left text.
4. Design every state: loading skeletons, empty, error, offline, unavailable, degraded provider, first run and sparse library.
5. Capture screenshots **with real content** at phone, tablet and desktop sizes. Store before-and-after pairs in `docs/design/screens/`. Screenshots that use synthetic content do not count as evidence of real-content design.
6. Run a heuristic usability review (Nielsen's ten heuristics) and WCAG 2.2 AA checks, both automated and manual: keyboard use, focus order, screen-reader names, reduced motion, large text and high contrast. Record manual and automated results separately.

### P2-10 | Platforms, in priority order

1. **Web** and a **Windows desktop installer**, unsigned for now, using an installer format suited to the chosen shell. It must provide folder access, watched folders, media keys and system media controls. The owner's main machine is Windows, so this comes first.
2. **Android:** an installable APK that has been built and installed on an emulator, and on a physical device if one is available [ANDROID DEVICE AVAILABLE: YES/NO]. It needs background playback, lock-screen controls, audio focus, headset handling and downloads.
3. **Linux** packages that launch normally, with the standard sandbox **enabled**.
4. **macOS and iOS**, which need a macOS host. Implement them, write the CI workflows, and mark them **blocked**, stating the exact step needed to unblock them.

Never call a platform device-verified without a run on a named device and OS version.

### P2-11 | Production readiness

- A multi-user server via Docker Compose, with an **in-app first-owner setup wizard** (no command line needed), invitations, private libraries, and HTTPS deployment documented with a reverse-proxy example.
- **Upgrade from 0.1.0:** back up `.data/` automatically, migrate playlists, likes, history and settings, test the rollback, and document every step. Mark destructive commands clearly.
- **Security:** prevent SSRF through provider and server URLs, path traversal in media roots, and credential exposure to the browser. Run dependency and secret scans. Keep test identities and debug routes out of production builds.
- **Privacy:** a settings page lists every online source, what each one receives (for example, search terms are sent to source X), and a switch to turn each one off. On first run, show which online sources are on. Analytics stay local by default.
- **Resilience:** isolate each provider's failures, bound retries with jitter, share a cache so rate limits are respected, and expose health and readiness checks with metrics that contain no user-specific labels.

### P2-12 | Real-world usability testing

**Automated persona walkthroughs** (Playwright or equivalent) record time on task, click counts and failures:

- **Persona A:** has about 3,000 Hindi film songs as MP3s on a USB drive, has never self-hosted anything, and wants them to look and play beautifully.
- **Persona B:** owns no music files and wants to discover new independent Hindi, Marathi and English music.
- **Persona C:** already runs a Navidrome server and wants a better interface and discovery on top of it.

**Owner acceptance package.** Write `docs/phase2/listener-acceptance.md`: a 30-minute script the owner can follow on a named build. It contains the tasks, a 1–5 rating per task, free-text notes, and fields for the build, OS and date. The status **listener-verified** is set only from the owner's completed record. Prepare the package, ask the owner to run it at a checkpoint, and continue other work while you wait. Never fill it in yourself.

---

## 5. Rules for evidence and honest reporting (REQUIRED)

**Status vocabulary:** planned · implemented/unverified · locally-verified (automated, local) · live-verified (against a real external service, dated) · device-verified (named device and OS) · listener-verified (owner record) · failing · blocked.

Every claim links to an evidence path: a test log, screenshot, measurement output or recording.

**What never counts as evidence:**

- A mocked provider counted as live.
- A synthetic-content screenshot counted as real-content UI.
- The number of passing tests presented as product quality.
- A written workflow counted as executed.
- A waveform test presented as proof of subjective sound quality.

**Report gaps plainly.** For example: *"Marathi playable recordings across enabled sources: 0 found (sampled 2026-xx-xx)."*

**Milestones.** Name the highest milestone verified *in sequence*. Do not describe later milestones as "working implementations" unless each listed capability has evidence.

---

## 6. Milestones and exit gates

| Milestone | Scope | Evidence required to close |
| --- | --- | --- |
| P2-M0 | P2-0 audit and baseline | `audit.md`, corrected `status.md`, baseline logs, local tag |
| P2-M1 | P2-1 research; provider evaluation; rights records | Competitive analysis with inspected versions, `sources.md`, decision records |
| **P2-M2** | **Real catalogue live**: at least 3 sources, starter shelf, synthetic content removed, a real-content first run on the web | B01–B03 and B09–B12 pass; sampled playback failure rates; `coverage.md`; real-content screenshots. **Send the owner a checkpoint update when this closes.** |
| P2-M3 | Catalogue model, enrichment, artist pages, a 50k-track library, server connectors, history import | B04–B08, B13–B15 pass; scan performance report |
| P2-M4 | Search, Home, onboarding, radio | Relevance metrics, shelf-rule audit, B18 |
| P2-M5 | UI redesign across all screens; gapless and loudness normalisation | Design direction doc, before-and-after screenshots, heuristic and accessibility results, B16–B17 |
| P2-M6 | Windows installer, Android APK, production server, 0.1.0 migration | Per-platform artefacts and logs, B19–B20, restore into a clean instance |
| P2-M7 | Recommendation re-evaluation; statistics and recaps on real events | ML post-mortem, metrics table, decision on which model is active |
| P2-M8 | Hardening, persona walkthroughs, release candidate, owner acceptance package | Clean-install verification, a release candidate with checksums, and the acceptance script ready (its *result* stays pending until the owner completes it) |

**Rules for running the milestones**

- When a gate passes, start the next milestone automatically.
- If an external dependency blocks a gate, such as a key, a device or the owner's listening session, leave the gate open and continue independent work.
- Do not postpone access control for any route that is exposed.

---

## 7. Regression suite

Keep the original cases A01–A15 identifiable in the suite. **Change A01:** a fresh install with no provider keys and no network plays a real starter recording, labelled with its licence, and the user can import music.

Add these cases:

| Case | Action | Expected result |
| --- | --- | --- |
| B01 | Fresh install, online, first launch | Home shows only real artists; a complete real recording plays, verified by decoded audio, within two clicks |
| B02 | Fresh install, external network off | The starter shelf plays; online sources show a calm offline state without repeated errors |
| B03 | Normal use, with Developer samples off | No synthetic item appears in Home, Search, recommendations, statistics or recaps |
| B04 | Search with a romanised query, then a Devanagari query | Each returns the matching fixture in the other script as its top result |
| B05 | Search for a composer | Returns works they composed even when the artist tag lists only the singers |
| B06 | Scan fixtures named "Shankar–Ehsaan–Loy", "A & B" and "A, B" | Protected names stay whole; other names split according to the configured rules |
| B07 | Scan a file with mojibake Devanagari tags | The text is repaired or flagged, never stored garbled without notice |
| B08 | Scan a generated 50k-track library, then rescan | Throughput and memory are reported; the rescan creates no duplicates; memory stays bounded |
| B09 | A provider times out during a search | Local results appear within budget; the provider shows a degraded badge |
| B10 | A provider recording is withdrawn, or its licence changes | The item becomes unavailable with a reason; playlists keep the entry and its position |
| B11 | Inspect any playable external track, and export a playlist | Attribution and licence are shown, and included in the export |
| B12 | Request an operation the rights record does not permit | The UI and the API refuse it consistently and explain why |
| B13 | Open a mainstream artist page built from open metadata | The discography is correct; items show "Not available here"; there are no playback attempts and no fake previews |
| B14 | Import a Spotify data-export fixture | A report of matched, ambiguous and unmatched items; nothing leaves the machine |
| B15 | Browse and play from a disposable Subsonic or Jellyfin container | Playback works; server credentials never reach the browser |
| B16 | Play a two-file continuous test signal | The boundary gap or discontinuity is below the stated threshold |
| B17 | Play fixtures at different loudness levels with normalisation on | Output lands within ±1 LU of the target |
| B18 | Open Home on a sparse catalogue | No empty shelves, and the duplicate rule is respected |
| B19 | Upgrade from a 0.1.0 data directory, then roll back | Playlists, likes and history survive; a backup exists; the rollback restores the prior state |
| B20 | Turn off one online source | All network requests to it stop, verified by a network capture |

---

## 8. Repository deliverables

Create or update these as each capability is built:

- **README**, rewritten for listeners first. It covers what you can listen to (honestly), where the music comes from, quick start for the Windows installer, Docker and from-source runs, real-content screenshots, a feature matrix and known limitations.
- `docs/phase2/audit.md`, `docs/phase2/listener-acceptance.md` and `docs/phase2/evidence/`
- `docs/research/competitive-analysis.md`
- `docs/catalogue/sources.md`, `coverage.md`, `starter-manifest.json` and the rights records
- `docs/decisions/`, with one ADR per consequential choice, including rejected shortcuts
- `docs/design/direction.md` and `docs/design/screens/`
- `docs/ml/postmortem-0.1.md` and the evaluation reports
- `docs/operations.md`, updated with the upgrade, backup, restore and rollback runbooks
- `THIRD_PARTY_NOTICES` covering fonts, libraries, codecs and bundled recordings
- `docs/status.md`, kept current (Section 9)

---

## 9. Working style and continuity

- Keep the short feedback loop: build a thin real path, use it as a listener, inspect what you see, fix the biggest problem, and repeat. Make routine decisions yourself and explain the consequential ones in plain language.
- After each meaningful increment, update `docs/status.md`: the L1–L10 rows, the milestone table, failing checks, exact commands, evidence paths, risks and the **next executable task**. Store no credentials or private listening data in it.
- When you resume a session, read this brief and the status file, inspect the working tree, rerun the smallest relevant check, and continue from the first unmet dependency. Do not rewrite the plan or rebuild components that work.
- Give a short update at each checkpoint: what changed, what a listener can now do, which checks actually ran, what failed and what comes next. Then keep working.
- **Ask the owner only for things you cannot do or decide yourself:** provider API keys they must register, approval of the provisional licence choice, access to devices, the location of their music folder, and the listening session. Never block other work while you wait.
- Do not push to remotes, publish packages, create external accounts or resources, incur costs, submit to app stores, expose a server publicly or use anyone else's credentials.

---

## 10. Completion report

When you stop, whether at a real execution boundary or at completion, report the following in plain language:

1. **What a listener can do now**, in a few sentences with no jargon.
2. **Catalogue table:** source, status (live-verified or other, with date), playable recordings and how they were counted, languages, licence types and the sampled failure rate.
3. **L1–L10 table,** with each criterion's status and evidence.
4. **Per-platform table:** built, installed, device-verified or blocked, and the artefact path.
5. The highest milestone verified **in sequence**.
6. Exact commands from a clean checkout, how to play the first real song, where data lives, and how to stop the app safely.
7. Known gaps, and the next action for each blocker.
8. What the owner should test next, linked to the acceptance script.

Keep four kinds of claim separate: locally verified, live-verified, device-verified and untested. Call a partial build a preview.

---

## 11. First actions

1. Run P2-0: read the docs, inspect the repository, run the baseline, audit everything, and correct `status.md`.
2. Start P2-1 and the P2-2 provider evaluation in parallel. Settle the evidence for the first source that permits full-track streaming.
3. Get **one real recording by a real artist from a live open source** playing end to end on Home, with attribution and a decoded-audio test. Then expand to three sources and the starter shelf, and remove the synthetic content from the default experience.
4. Close P2-M2 and send the owner a checkpoint update telling them exactly what to open and what to try.
5. Continue through P2-M8 until the agreed scope is verified as far as this environment allows.
