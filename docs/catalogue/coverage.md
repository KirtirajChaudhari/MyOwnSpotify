# Catalogue coverage · measured 2026-12-14

All counts were measured live on 2026-12-14 with the scripts named below. None are estimates. Where a method is a keyword proxy, this file says so.

## Playback reliability (sampled, end-to-end decode)

Method: `SOURCES=<id> node scripts/sample-sources.js 25`, seed 20261214. For each source the script pools results from seeded random query words. It draws 25 distinct tracks at random and decodes each **entire** file with FFmpeg 8.1.2 from its source URL. A pass needs FFmpeg to exit cleanly, the decoded length to be at least 90% of the stated duration, and a peak level above −60 dBFS. Downloads are paced at 4 s or more apart. The raw results are in `evidence/live-sample-2026-12-14-*.json`.

| Source | Pool | Sampled | Failed | Failure rate | Licences seen | Distinct artists |
| --- | ---: | ---: | ---: | ---: | --- | ---: |
| Internet Archive (netlabels, CC0/BY/BY-SA) | 80 | 25 | 2 | 8 % | CC BY 3.0, CC BY-SA 3.0, CC BY 4.0 | 15 |
| Wikimedia Commons, run 1 | 86 | 25 | 20 | 80 % (18 refused with HTTP 429, 2 truncated mid-transfer) | — | — |
| Wikimedia Commons, run 2 (waits for `Retry-After`) | pending | — | — | — | — | — |

In Commons run 1, the five decodes that completed all passed. The 20 failures were the source refusing or cutting off scripted downloads (HTTP 429), not files that would not decode. Run 1 spaced downloads 4 s apart and did not wait for `Retry-After`. Run 2 waits as long as the source asks before each decode (`evidence/sample-commons.log`).

Both Internet Archive failures were transfers that ended early: FFmpeg exited non-zero after 3 s and after 67 s of audio. They were not retried. This is a decoder check, not a listening test.

## Languages

Method: `node scripts/coverage.js`. Wikimedia Commons figures are **keyword proxies**: the search is `filetype:audio "<Language>" (song OR music OR folk OR geet OR bhajan)`. "Playable in first 50" is how many of the first 50 hits pass Timbra's music and licence filter (45 s or longer, not a pronunciation file, streamable licence). Internet Archive figures count netlabel items with a CC0/BY/BY-SA licence whose `language` field matches the language code or name, and items matching the language name as a keyword.

Run on 2026-12-14 (`evidence/coverage-2026-12-14.json`). "error" means Wikimedia's rate limit refused that request after the retries; it is not a zero.

| Language | Commons keyword hits | Commons playable in first 50 | Of those, bundleable (CC0/BY/BY-SA) | IA items, language field | IA items, keyword |
| --- | ---: | ---: | ---: | ---: | ---: |
| Hindi | 4,476 | 43 | 13 | 0 | 1 |
| Marathi | 17,102 | 12 | 9 | 0 | 0 |
| Tamil | 28,039 | error | error | 0 | 4 |
| Telugu | error | 28 | 1 | 0 | 0 |
| Bengali | 7,846 | 50 | 5 | 0 | 0 |
| Kannada | 3,683 | 12 | 9 | 0 | 0 |
| Malayalam | 65,949 | 34 | 27 | 0 | 0 |
| Gujarati | 1,767 | 27 | 22 | 0 | 0 |
| Punjabi | 7,383 | 14 | 5 | 0 | 0 |
| Odia | 142,117 | 17 | 14 | 0 | 0 |
| Bhojpuri | 142 | 6 | 4 | 0 | 0 |
| English | 4,474,124 | 41 | 24 | 133 | 22 |
| Spanish | 30,026 | 42 | 32 | 21 | 9 |

Internet Archive netlabel items with a CC0, CC BY or CC BY-SA licence in total: **4,001**. Items whose `language` field is Hindi or Marathi: **0**.

The "playable" column counts candidates that pass the automatic filter, not tracks a person has checked as music in that language. Before 2026-12-14's filter change, a bird recording passed this filter (it is now excluded), so some non-music may remain.

Most Commons keyword hits are pronunciation recordings, not music, so the raw hit counts overstate available music by a large factor. The "playable" column is the meaningful one.

## Starter collection

See `starter-manifest.json` for the tracks, languages, licences and checksums.
