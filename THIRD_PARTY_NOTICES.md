# Third-party notices

Timbra's own code is MIT licensed (see `LICENSE`). The MIT choice is provisional and needs owner review before publication. Every runtime dependency below uses a permissive licence that is compatible with MIT.

The generated [licence texts](docs/dependency-licenses.txt) accompany these packages. Rebuild them and the JSON inventory with `node scripts/inventory.js`.

## Runtime dependencies (bundled into the web client or server)

Versions are pinned in `package-lock.json`. Regenerate this list with the command at the end of this file.

| Package | Version | Licence |
| --- | --- | --- |
| preact | 11.3.0 | MIT |
| lucide-preact (icons) | 1.91.0 | ISC |
| idb-keyval | 6.3.0 | Apache-2.0 |
| music-metadata | 13.5.1 | MIT |
| cookie | 2.0.2 | MIT |
| strtok3 | 10.9.0 | MIT |
| token-types | 6.2.0 | MIT |
| @tokenizer/token | 0.3.0 | MIT |
| @borewit/text-codec | 0.2.3 | MIT |
| media-typer | 2.0.0 | MIT |
| ieee754 | 1.2.1 | BSD-3-Clause |
| debug | 4.4.3 | MIT |
| ms | 2.1.3 | MIT |
| win-guid | 0.2.1 | MIT |

idb-keyval is Apache-2.0. Redistributions of the bundled client must keep its licence text, which ships at `node_modules/idb-keyval/LICENCE`.

## Desktop package

The Windows, macOS and Linux packages redistribute Electron 45.7.0 (MIT) and Chromium. Their licence texts ship inside every package as `LICENSE` and `LICENSES.chromium.html`. Chromium's media stack includes FFmpeg under LGPL-2.1+, as distributed by Electron.

## Mobile client

The `mobile/` client uses Expo SDK 58 and React Native 0.88 (MIT) plus `expo-audio`, `expo-document-picker` and `expo-file-system` (MIT). Their versions are pinned in `mobile/package-lock.json`.

## Development-only tools (not redistributed)

These tools build and test the project. None of them ships in an artefact: esbuild, Playwright, axe-core, Biome, Prettier and TypeScript. FFmpeg 8.1.2 (LGPL/GPL build) is invoked by the test scripts to create test files. Timbra does not bundle or link FFmpeg.

## Fonts

No fonts are bundled. The interface uses the platform's system UI font.

## Audio and artwork

| Item | Origin | Status |
| --- | --- | --- |
| Starter collection (`dist/st*.*`) | Real recordings by their named artists, fetched at build time from Wikimedia Commons and the Internet Archive | CC0, CC BY or CC BY-SA, per track. The full list with titles, artists, licences, source pages, attribution text and SHA-256 checksums is in `docs/catalogue/starter-manifest.json`, which is the authoritative notice for these recordings. Attribution is also shown in the app. |
| `demo0.wav`–`demo4.wav` (developer samples, hidden by default) | Synthesised at build time by `scripts/music.js` | Original works with separate proposed CC0 1.0 dedication pending owner review. The demo artists and album names are fictional. |
| `art*.svg`, `hero.svg` | Generated at build time by `scripts/art.js` | Original works with separate proposed CC0 1.0 dedication pending owner review |
| "Wikipedia guitar solo" by Leechfoot | [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Wikipedia_guitar_solo.ogg) | CC0 1.0. Fetched on user action and checked against a SHA-256 hash. It is not bundled with the web build. |

The licence of the software never grants rights to recordings, compositions, lyrics or artwork that users import or publish. Users remain responsible for those rights.

## Regenerating the dependency inventory

```sh
node -e "for(const [k,v] of Object.entries(require('./package-lock.json').packages))if(k&&!v.dev)console.log(k.replace(/.*node_modules\//,''),v.version,v.license)"
```
