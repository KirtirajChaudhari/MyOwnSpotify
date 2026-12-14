# Operating Timbra

This runbook covers a single self-hosted instance. Commands are shown for POSIX shells and Windows PowerShell where they differ. Commands marked **destructive** delete data.

## Where data lives

| Data | Location | Notes |
| --- | --- | --- |
| Server library, accounts, sessions, playlists synced to the server | `$DATA/library.sqlite` (default `.data/`). Docker: the `library` volume at `/data`. Desktop: the Electron user-data folder (`%APPDATA%\Timbra` on Windows, `~/Library/Application Support/Timbra` on macOS, `~/.config/Timbra` on Linux). | SQLite in WAL mode. Back it up with the command below, not by copying a running file. |
| Your original music on the server | `MEDIA_ROOT` | Mounted read-only in Docker. Timbra never writes, moves or deletes originals. |
| Music added in a browser ("Add my music") | That browser's IndexedDB for this site | Never uploaded. Clearing site data removes it. Browsers may evict storage under pressure. |
| Offline downloads, queue, likes, local playlists, history | That browser's IndexedDB and localStorage | Scoped per signed-in account on that device. |
| Mobile copies | App document folder `music/` | Removed when the app is uninstalled. |

Listening history stays on the device that recorded it. There is no remote analytics collector. Playing the Wikimedia Commons recording contacts `upload.wikimedia.org` directly.

## Start

Prerequisites: Node.js 22.15 or newer and npm. The first `npm ci` downloads packages. After that, no internet connection is needed at runtime.

```sh
npm ci
npm start                 # builds, then serves http://127.0.0.1:4173
curl -fsS http://127.0.0.1:4173/health
```

PowerShell: `Invoke-RestMethod http://127.0.0.1:4173/health`

The server listens on loopback only. A local demo never becomes a network service by accident. For access from other devices, use the Docker deployment behind HTTPS (below).

### Accounts and a mounted collection

```sh
MEDIA_ROOT=/srv/music MEDIA_OWNER=alice npm start
node server/admin.js invite alice     # prints a one-time code, valid 15 minutes
```

PowerShell: `$env:MEDIA_ROOT='D:\Music'; $env:MEDIA_OWNER='alice'; npm start`

Enter the code under Settings, then choose **Rescan mounted folder**. Rescans are incremental: unchanged files are skipped and moved files keep their identity.

## Docker Compose

```sh
MEDIA_PATH=/srv/music MEDIA_OWNER=alice docker compose up -d --build
docker compose ps                                   # wait for "healthy"
docker compose exec timbra node server/admin.js invite alice
```

The compose file publishes the port on `127.0.0.1:4173` only. It runs as the `node` user with a read-only root filesystem, no capabilities and a read-only media mount.

### Stop versus remove

- `docker compose stop` or `docker compose down` stops the service. All data is kept.
- **Destructive:** `docker compose down -v` also deletes the `library` volume, which holds accounts, sessions and server playlists. Your media folder is untouched because it is mounted read-only. Make a backup first.

## Remote access over HTTPS

Put a TLS reverse proxy on the host in front of `127.0.0.1:4173`. Set `PUBLIC_ORIGIN` to the exact public origin. The proxy must pass the original `Host` header. Example with Caddy:

```
music.example.org {
  reverse_proxy 127.0.0.1:4173
}
```

Then start Timbra with `PUBLIC_ORIGIN=https://music.example.org`. Session cookies become `Secure`. Requests with any other Host or Origin are refused with HTTP 403.

## Backup

`backup` writes a consistent snapshot with SQLite `VACUUM INTO`. The server can keep running. It refuses to overwrite an existing file.

```sh
mkdir -p backups
node server/admin.js backup backups/timbra-2026-12-14.sqlite
docker compose exec timbra node server/admin.js backup /data/backup-2026-12-14.sqlite
docker compose cp timbra:/data/backup-2026-12-14.sqlite ./backups/
```

The backup covers the server database only. Back up `MEDIA_ROOT` with your usual file backup. Browser-only imports and downloads are not on the server: use **Export library and history** in Settings for metadata and retain separate backups of original files. The JSON contains no audio.

## Restore

First prove the restore on a disposable instance, then replace production.

```sh
mkdir -p /tmp/timbra-restore
cp backups/timbra-2026-12-14.sqlite /tmp/timbra-restore/library.sqlite
DATA=/tmp/timbra-restore PORT=4180 MEDIA_ROOT=/srv/music MEDIA_OWNER=alice node server/main.js
```

Sign in on port 4180 and confirm that playlists, their order, member access and mounted tracks are present. Media references are stored relative to `MEDIA_ROOT`, so mount the same collection.

To replace production:

1. Stop Timbra.
2. Move the current `library.sqlite`, `library.sqlite-wal` and `library.sqlite-shm` aside. Do not delete them until the restore is checked.
3. Copy the backup to `$DATA/library.sqlite`.
4. Start Timbra and check `/health`.

## Upgrade and rollback

The schema version lives in SQLite `user_version`. Migrations run forward automatically in one transaction at startup. A database created by a newer Timbra refuses to open in an older one with "Database requires newer Timbra". This prevents silent damage.

1. Back up (above).
2. Update the code (`git pull`) or the image, then `npm ci && npm start` or `docker compose up -d --build`.
3. To roll back, stop the new version, restore the backup made in step 1, then start the old version. Rolling back without restoring fails safely because of the version check.

## Accounts and sessions

| Action | Command |
| --- | --- |
| Invite or re-invite | `node server/admin.js invite NAME` |
| Revoke all of an account's sessions and pending codes | `node server/admin.js revoke NAME` |
| Revoke one device | This device → Devices → Revoke, while signed in |

There are no default credentials. Codes are single-use and only their SHA-256 digest is stored.

## Troubleshooting

| Signal | Likely cause | Action |
| --- | --- | --- |
| `/health` fails | Server not running or port in use | Check the process output. Change `PORT`. |
| HTTP 403 on every page | Host or Origin mismatch | Use `127.0.0.1` or `localhost` locally. Behind a proxy, set `PUBLIC_ORIGIN` and forward `Host`. |
| "Sign in again" | Session expired after 30 days or was revoked | Ask the operator for a new code. |
| Rescan reports unreadable files | Corrupt file, unsupported codec or no duration | Check the file with `ffprobe`. Other files still index. |
| "Rescan changed recording" (HTTP 409) | File changed after the last scan | Run Rescan. |
| "Scan in progress" (HTTP 409) | Another scan is running | Wait for it to finish. |
| "Database requires newer Timbra" | Older code opening a newer database | Upgrade, or restore a backup taken before the upgrade. |
| Wikimedia track "Recording changed" | Upstream file changed | The hash check refuses it. Report an issue so the manifest can be reviewed. |

## Privacy and diagnostics

Only the configured mount owner can GET /api/metrics while signed in. Counters are process-local. Rising unreadable counts indicate scan or format trouble. Peer failures indicate an unavailable or withdrawn upstream. Database bytes exclude originals and WAL space. The tab-local Settings counters show playback starts, stalls and queue depth without sending track IDs to the operator. No external collector is configured.

Server data persists until explicitly removed. Revoke sessions after restoring a backup because it includes token digests. Keep the database, snapshots and feed secrets private. Rotate peer keys on both hosts together. For a withdrawal, open the track options as its owner and use Withdraw, then rescan after any changes to the mount. Inspect the reports table locally for reported accounts. Contact the operator privately about shared material. Client history can be cleared in History. Removing an IndexedDB copy or clearing site storage is destructive to device-only data. Export references and keep originals first. Mount backups and app backups have separate retention policies controlled by the operator.
