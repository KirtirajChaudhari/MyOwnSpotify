# Catalogue coverage · measured 2026-12-14

All counts were measured live on 2026-12-14 with the scripts named below. None are estimates. Where a method is a keyword proxy, this file says so.

## Playback reliability (sampled, end-to-end decode)

Method: `SOURCES=<id> node scripts/sample-sources.js 25`, seed 20261214. For each source the script pools results from seeded random query words. It draws 25 distinct tracks at random and decodes each **entire** file with FFmpeg 8.1.2 from its source URL. A pass needs FFmpeg to exit cleanly, the decoded length to be at least 90% of the stated duration, and a peak level above −60 dBFS. Downloads are paced at 4 s or more apart. The raw results are in `evidence/live-sample-2026-12-14-*.json`.

| Source | Pool | Sampled | Failed | Failure rate | Licences seen | Distinct artists |
| --- | ---: | ---: | ---: | ---: | --- | ---: |
| Internet Archive (netlabels, CC0/BY/BY-SA) | 80 | 25 | 2 | 8 % | CC BY 3.0, CC BY-SA 3.0, CC BY 4.0 | 15 |
| Wikimedia Commons | pending | — | — | — | — | — |

Both Internet Archive failures were transfers that ended early: FFmpeg exited non-zero after 3 s and after 67 s of audio. They were not retried. This is a decoder check, not a listening test.

## Languages

Method: `node scripts/coverage.js`. Wikimedia Commons figures are **keyword proxies**: the search is `filetype:audio "<Language>" (song OR music OR folk OR geet OR bhajan)`. "Playable in first 50" is how many of the first 50 hits pass Timbra's music and licence filter (45 s or longer, not a pronunciation file, streamable licence). Internet Archive figures count netlabel items with a CC0/BY/BY-SA licence whose `language` field matches the language code or name, and items matching the language name as a keyword.

Results are pending: the first measurement run stopped at Tamil because Wikimedia returned `ratelimited`. The two complete rows from that run:

| Language | Commons keyword hits | Commons playable in first 50 | Of those, bundleable | IA items (language field) | IA items (keyword) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Hindi | 4,476 | ≥ 25 (capped at 25 in that run) | 10 | 0 | 1 |
| Marathi | 17,102 | 12 | 9 | 0 | 0 |

Most Commons keyword hits are pronunciation recordings, not music, so the raw hit counts overstate available music by a large factor. The "playable" column is the meaningful one.

## Starter collection

See `starter-manifest.json` for the tracks, languages, licences and checksums.
