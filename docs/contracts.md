# Service and integration contracts

The executable HTTP handlers in `server/api.js` own the protocol. These are preview contracts. Paths below start at `/api/`. GET and HEAD are reads. Writes require POST, JSON, an X-Timbra header of 1, same origin and at most 256000 bytes. Browser credentials are HttpOnly, SameSite Strict and Secure when PUBLIC_ORIGIN is set. The service checks Host and supplied Origin and does not enable CORS. Keep a single operator-controlled HTTPS origin. Unavailable permissions are denied by default.

Responses are JSON except media bytes. Failures have code HTTP_ followed by status, plus message. On 401 sign in again. On 403 stop and check membership. On 404 restore a source or skip. On 409 refresh and explicitly reapply a conflicting change. On 416 inspect Content-Range. Transport interruption can terminate an already-started response. Automatic retries are disabled for writes. Polling is best effort. Operator and client timeouts differ.

| Route | Method and contract |
| --- | --- |
| me, login, logout | GET me returns {} for a guest. POST login with code consumes a 15-minute random token and sets a 30-day device cookie. POST logout with {} revokes it. |
| devices, revoke | GET device IDs and expiry within this account. POST revoke with device ID in device. |
| scan, tracks, audio/{id} | Mount owner POSTs {} to scan. GET tracks in ascending ID order with offset and at most 200 results, then advance while more. GET or HEAD audio requires ownership or publication on each request. Full response 200, single byte interval 206, invalid interval 416. Multiple ranges fall back to full content. |
| credits, publish | Mount owner POSTs id, title, artist, album, albumArtist, no and optional small JPEG data URL cover for a private draft. POST id and terms to permit member streams. syndicate must also be true for peers. Empty terms withdraws. Rescans carry overrides by content identity. Operators should review reports in the reports table, withdraw infringing material and revoke access. Existing open streams and copies already delivered cannot be recalled. |
| mixes, mix, share | GET mixes visible to the current member. POST mix with id, unique op, expected version (0 creates), body containing name and ordered entries with uid and id. One SQLite transaction validates permission, operation and revision, then replaces the snapshot and inserts a receipt. First commit wins. Replay the same op after an uncertain response. Owner POSTs share with id, member and role editor, viewer or remove. Permission precedes replay checks. Sync explicitly via Save to server and Load. Device data and previously downloaded references persist after revocation. |
| live | POST with op using the state machine in server/live.js. Offers contain target and a state with q and playing. Poll approximately every 550 ms. Advance with matching id, rev and phase. The receiver prepares decoding and acknowledges ready, the source pauses and sends released with the latest position, the target starts and reports started, the source confirms complete. Offers live 12 s then phases 8 s each. Rooms have a 15 s host lease. Host sends state on sync. Guests join with the room code, then sync independently. Host kick, member leave and revocation take effect on the next request. Social ops profile and contact allow explicit profile activity, follow, mute, report, block and remove. Blocking applies to shared counts and room access. Revoke playlist membership separately. |

## Authorised adapters

The v1 Commons adapter in `shared/commons.js` is a one-entry static catalogue, selected by the listener. Metadata, terms and the single fixed resolution URL are part of the manifest. Acquisition requires a known SHA-256 and size cap. No search scraping or third-party API keys. On HTTP 429 stop and wait for a manual retry. A change of content requires review. Add sources with provenance, stable versioned identities, permission checks per operation, explicit network consent, bounded resolution, attribution, expiry policy and a denied-operation test. Keep secrets on the server. Update CSP only for approved destinations.

Two self-hosters can exchange an authenticated v1 feed. Generate a random secret of at least 32 characters outside the repository. Inject FEED_SECRET on the publisher, PEER_SECRET with the same value on the consuming host, and PEER_ORIGIN as the exact publisher HTTPS origin without a trailing slash. Plain HTTP is accepted only on loopback. Restart both after rotation. Only recordings explicitly syndicated by the artist appear. GET feed?offset=0 with Authorization Bearer credentials returns version, more, tracks with id, title, artist, album, terms, format, duration. Consumer uses the configured origin and validated 64-hex id to construct audio paths. Redirects and metadata-supplied destinations are refused. GET peer/tracks and peer/audio/{id} require local membership. The browser currently reads the first peer page. Test two independent loopback databases with tests/server.test.js.

| Source | Display and play | Seek | Proxy | Save offline | Transform or redistribute | Lyrics |
| --- | --- | --- | --- | --- | --- | --- |
| Generated demo | Yes | Yes | Local | Yes | Review licence first | User supplied |
| Device import | Local only | Decoder dependent | No | Already a device copy | No | User supplied |
| Mounted original | Owner or published members | Yes | Only explicit syndication | No | No | User supplied |
| Peer | Members while published | Yes | Configured peer only | No | No | User supplied |
| Commons CC0 | On opt-in | Yes | No | Verified copy | No app operation | User supplied |

Buffering is transient. Download is an IndexedDB copy. There is no permanent file export, server transcode or hosted lyrics source. The web app does not cache authenticated HTTP responses. Any copy permitted offline is usable without online revalidation. Browser eviction can remove local data.
