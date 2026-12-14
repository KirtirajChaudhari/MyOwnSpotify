# 0003 · Real starter collection; synthesised tones become developer samples

Date: 2026-12-14 · Status: accepted

## Decision

- The default experience opens on a starter collection of real recordings by real artists. Each is CC0, CC BY or CC BY-SA, per the bundling policy in brief 3.3.
- `scripts/starter.js --refresh` resolves the curated picks against the live sources, enforces that policy, downloads each file politely (serially, honouring `Retry-After`), and writes `docs/catalogue/starter-manifest.json` with SHA-256 checksums and full rights records.
- Audio is not committed to Git. `npm run build` fetches the files into `dist/` and verifies each checksum. Only verified files are listed in the client, so a partial or offline build never shows broken items.
- Proposed size budget: 80 MB. **Owner decision pending:** confirm or change `[STARTER SIZE LIMIT MB]`.
- The five synthesised excerpts from 0.1.0 are now *Developer samples*, off by default. When on, they appear only in a labelled Home section. They are never counted in history, recap or recommendations while off. Automated suites switch them on for the device with `localStorage["timbra.devSamples"] = "1"`.
- Installs that started on 0.1.0 keep all their data. A queue made only of samples is replaced with the starter queue. Likes, playlists and history entries that point at samples are kept but hidden.

## Consequences

- The first build needs network access and can take several minutes, because Wikimedia rate-limits downloads.
- Docker builds fetch the starter set during `npm run build` inside the image build. A build with no network produces an image without starter files, and Home then says so plainly.
