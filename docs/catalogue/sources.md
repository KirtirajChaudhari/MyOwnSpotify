# Catalogue sources · evaluated 2026-12-14

Decisions follow brief section 3. Each decision is one of: enable, enable with owner configuration, link-out only, or reject. Evidence files are in `docs/catalogue/evidence/`. Terms were read on 2026-12-14 unless another date is given.

## Summary

| Source | Decision | Access | Full tracks | Offline | Bundle in packages |
| --- | --- | --- | --- | --- | --- |
| Wikimedia Commons | **Enable** | No key. Descriptive User-Agent required. | Yes | Per item: CC0, CC BY, CC BY-SA and PD | CC0, CC BY, CC BY-SA only |
| Internet Archive (netlabels collection) | **Enable** (owner review of current terms requested) | No key. Descriptive User-Agent required. | Yes | CC0, CC BY, CC BY-SA items only | CC0, CC BY, CC BY-SA only |
| Jamendo | **Enable with owner configuration** (`JAMENDO_CLIENT_ID`) | Free client ID, non-commercial use only | Yes | **No.** The API terms forbid offline access. | No |
| Audius | **Blocked**: the terms could not be read | No key | Unknown | Off | No |
| ccMixter | **Reject** for playback | Query API, no key | Files refuse third-party requests | No | No |
| Free Music Archive | **Reject**: no API | — | — | — | — |
| Funkwhale pod open.audio | **Reject**: the API returns 404 | — | — | — | — |
| Openverse | **Not used** | No key | It aggregates other sources. Jamendo audio through Openverse would bypass Jamendo's own API terms. | — | — |
| iTunes Search, Deezer previews | Off. Not evaluated in this pass. | — | 30-second previews only | — | — |
| YouTube, Spotify, JioSaavn, Gaana and similar | **Reject** (brief 3.1). See `docs/decisions/0002-no-unlicensed-streams.md`. | — | — | — | — |

Every enabled source keeps the rights record from brief 3.3 on each track: `rights.licence`, `licenceUrl`, `source`, `attribution` and `ops` (stream, cache, offline, redistribute, transform, artwork, lyrics). The code is in `server/providers.js`. Lyrics display is off for every source.

## Wikimedia Commons

- **Terms.** [Reusing content outside Wikimedia](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia) (page edited 2 November 2026): "If attribution is required, provide attribution", and the creator, not the uploader, must be credited. The licence is stated per file. The Wikimedia Foundation gives no warranty on licensing.
- **Etiquette.** The [User-Agent policy](https://foundation.wikimedia.org/wiki/Policy:User-Agent_policy) (edited 27 March 2026) requires a descriptive User-Agent with contact details, or requests fail with HTTP 403. [API:Etiquette](https://www.mediawiki.org/wiki/API:Etiquette) (edited 13 May 2026) asks for serial requests and caching. Timbra sends `Timbra/0.1.0 (open-source music player; <TIMBRA_CONTACT>)`, runs one request at a time per host with a gap between requests, caches responses for 10 minutes, and backs off with jitter on 429 and 5xx.
- **Observed limits.** On 2026-12-14 the API answered "You are making too many requests" after about ten parallel searches. Scripted downloads from `upload.wikimedia.org` received HTTP 429 with `Retry-After: 600` after four files. The starter script therefore downloads one file at a time, waits as long as the source asks, and caches completed files.
- **Playback.** The browser plays the original file directly from `upload.wikimedia.org`. That host sends `Access-Control-Allow-Origin: *` and supports byte ranges (observed 206 on a ranged request). Timbra does not proxy the audio.
- **What the source receives.** Search terms, and the IP address of the device that plays.
- **Licences accepted.** For streaming: CC0, CC BY, CC BY-SA, the CC NC and ND variants, and "Public domain". Only CC0, CC BY and CC BY-SA may be downloaded or bundled. Clips shorter than 45 s and `LL-`/language-prefixed pronunciation files are filtered out as non-music.
- **Known gap.** A Commons "Public domain" tag can depend on jurisdiction. Such items stream but are never bundled.

## Internet Archive

- **Terms.** The live `archive.org/about/terms.php` is a JavaScript application that returned no terms text to automated fetches. A Wayback Machine copy captured on 2024-06-02 (`evidence/archive-terms-wayback-20240602.txt`) shows the Terms of Use dated 31 Dec 2014. It says access is "for scholarship and research purposes only", but also: "If a Creative Commons or other license has been declared for particular material on the Archive, to the extent you trust the declaration and declarer … you may use the content according to the terms and conditions of the applicable license."
- **Decision.** Use only items in the `netlabels` collection whose `licenseurl` declares CC0, CC BY or CC BY-SA. **Uncertainty:** the current live terms were not read, and the uploader, not the Archive, declares the licence. The owner should read the live terms page in a browser and confirm.
- **Etiquette.** [Bots, LLMs and Automated Access](https://archive.org/developers/bots.html) requires a descriptive User-Agent, honouring 429 and `Retry-After`, and caching. Timbra waits at least 1 s between requests to `archive.org` and caches item metadata for 24 h.
- **Playback.** Direct from `archive.org/download/…`, which redirects to a storage node that sends `Access-Control-Allow-Origin: *` and returned 206 to a ranged request.
- **What the source receives.** Search terms, and the IP address of the device that plays.

## Jamendo

- **Terms.** [API Terms of Use](https://devportal.jamendo.com/api_terms_of_use), last modified 17 September 2013. Non-commercial use is free (clause 3.3), and each application needs its own client ID (clause 2). "Applications must not be specifically designed to cache the content nor offering an offline access to the content" (3.3). Attribution must credit the artist and Jamendo, with a backlink per item (4.1). The application name must not use Jamendo's marks (4.2). The developer page lists up to 35,000 requests a month for non-commercial apps.
- **Decision.** Enabled only when the operator sets their own `JAMENDO_CLIENT_ID`. Offline, cache and bundling are permanently off for Jamendo items. The key stays on the server.
- **Status.** Implemented and unverified. No key is configured, so there is no live verification. **Owner action:** register a client ID at devportal.jamendo.com if you want this source.

## Audius

- `audius.co/legal/api-terms` and `audius.co/legal/terms-of-use` returned HTTP 403 to automated requests. The developer docs did not render their API reference. A browser-automation attempt to read the terms was not pursued. The API itself answered, for example `/v1/tracks/trending`, but Timbra will not use it without readable terms.
- **Owner action:** read https://audius.co/legal/api-terms in a browser. If it permits third-party streaming, the adapter can be added.

## ccMixter

- [Terms](https://ccmixter.org/terms): each track carries its own CC licence and must be attributed as the author requires. Section 8 covers API use.
- File URLs such as `ccmixter.org/content/<user>/<file>.mp3` returned HTTP 403 to non-browser requests on 2026-12-14. Getting around that block would violate brief 3.1, so the source is rejected for playback.
