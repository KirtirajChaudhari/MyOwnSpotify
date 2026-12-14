# 0001 · Server-side provider registry, direct playback from source hosts

Date: 2026-12-14 · Status: accepted

## Context

Phase 2 needs real music from several lawful sources. Each source needs a rights record, rate limiting and attribution, and some need operator keys.

## Decision

- Providers live in one server module, `server/providers.js`. Each adapter has an id, a version, its fixed hosts, a terms URL, a plain-language "receives" statement, `search`, and a normaliser that attaches the rights record.
- Search and metadata requests go through the server. This keeps keys server-side, lets one cache and pacing queue serve every client, and keeps the browser's CSP narrow.
- Audio plays in the browser directly from the provider's media host, with `crossOrigin="anonymous"`. Timbra does not relay or proxy audio. The CSP lists exactly those hosts.
- Switching a source off is a per-device setting. The client stops sending that source id, so the server makes no request to it on that device's behalf.
- On a network-facing instance (`PUBLIC_ORIGIN` set), catalogue search requires a session, so the server cannot be used as an anonymous search relay.

## Consequences

- Provider hosts see the listener's IP address when audio plays. This is disclosed in Settings → Online sources and on the "Where does the music come from?" page.
- Adding a source means adding its hosts to the CSP in `server/main.js` and an adapter in `server/providers.js`.
