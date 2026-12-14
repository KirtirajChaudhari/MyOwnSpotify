# Security policy

## Reporting a vulnerability

No private reporting channel has been set up yet. The project has not been published. Before publication, the owner must enable a private channel, such as GitHub private vulnerability reporting, and list it here.

Until then, do not describe vulnerabilities in public issues. Contact the repository owner directly through the hosting platform and ask for a private channel.

## Supported versions

Only the latest commit on `main` receives fixes during the preview.

## Security model in brief

- The server binds to loopback unless it runs in the container or behind a configured `PUBLIC_ORIGIN`.
- Accounts sign in with single-use codes that expire after 15 minutes. Only SHA-256 digests of codes and session tokens are stored. Session cookies are `HttpOnly`, use `SameSite=Strict`, and are `Secure` behind HTTPS.
- State-changing API requests require JSON plus a custom header. The server checks Host and Origin.
- Every media, playlist and live-session request is checked against the signed-in account. Media paths are confined to `MEDIA_ROOT`, and symbolic links are refused.
- Browser imports stay on the device. Publication uses the server mount.
- Outbound fetches go only to fixed, operator-configured destinations, with redirects refused and size limits applied. There is no general media proxy.

See `docs/operations.md` for deployment hardening.
