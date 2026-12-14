import { thumbnail } from "./files.js";

import { commons } from "../shared/commons.js";
import {
  state as s,
  p,
  me,
  notice,
  request,
  save,
  seek,
  current,
} from "./player.js";
import { lyrics } from "../shared/find.js";
import { useEffect, useState } from "preact/hooks";
export function Words() {
  const id = current(),
    lines = s.words[id] || [];
  const index = lines.findLastIndex(
    (l) => l.time !== null && l.time <= s.q.position,
  );
  const [auto, follow] = useState(false);
  useEffect(() => {
    if (auto)
      document
        .querySelector(".verse.active")
        ?.scrollIntoView({ block: "center" });
  }, [index, auto]);
  if (!id) return null;
  return (
    <>
      <h2>Lyrics</h2>
      <p>
        {lines.length
          ? "Device copy"
          : "No lyrics supplied. Add your own LRC or text file."}
      </p>
      <input
        type="file"
        aria-label="Import lyrics"
        accept=".lrc,.txt"
        onChange={async (e) => {
          const file = e.target.files[0];
          if (!file || file.size > 120000)
            return notice("Select a file under 120 KB");
          s.words[id] = lyrics(await file.text());
          save();
        }}
      />
      {lines.length > 0 && (
        <>
          <button type="button" onClick={() => follow(!auto)}>
            {auto ? "Manual scroll" : "Follow live"}
          </button>
          <div onWheel={() => follow(false)} onTouchStart={() => follow(false)}>
            {lines.map((l, i) =>
              l.time === null ? (
                <p>{l.body}</p>
              ) : (
                <button
                  type="button"
                  class={"verse " + (index === i ? "active" : "")}
                  onClick={() => seek(l.time)}
                >
                  {l.body}
                </button>
              ),
            )}
          </div>
        </>
      )}
    </>
  );
}
export function safeAction(action) {
  return async (e) => {
    try {
      await action(e);
    } catch (err) {
      notice(err.message);
    }
  };
}
export async function refresh() {
  if (!me.name) return;
  const rows = [];
  for (let offset = 0; ; offset += 200) {
    const data = await request("tracks?offset=" + offset);
    rows.push(...data.tracks);
    if (!data.more) break;
  }
  p.server = rows;
  p.refresh();
  if (me.peer)
    request("peer/tracks")
      .then((data) => {
        p.server = [...rows, ...data.tracks];
        p.refresh();
      })
      .catch(() => notice("Peer unavailable · local music still works"));
}
export function Account() {
  return (
    <section>
      <h2>Server library</h2>
      {!me.name ? (
        <form
          onSubmit={safeAction(async (e) => {
            e.preventDefault();
            await request("login", {
              code: e.target.elements.code.value.trim(),
            });
            location.reload();
          })}
        >
          <label>
            One-time code{" "}
            <input type="password" name="code" required autoComplete="off" />
          </label>
          <button type="submit">Sign in</button>
        </form>
      ) : (
        <>
          <p>Signed in as {me.name}. Device data stays in this browser.</p>
          <button
            type="button"
            onClick={safeAction(async () => {
              await request("logout", {});
              location.reload();
            })}
          >
            Sign out
          </button>
          {me.scan && (
            <button
              type="button"
              onClick={safeAction(async () => {
                notice("Scanning…");
                const r = await request("scan", {});
                await refresh();
                notice(
                  r.added +
                    " indexed · " +
                    r.unchanged +
                    " unchanged · " +
                    r.errors +
                    " unreadable · " +
                    r.duplicates +
                    " duplicates",
                );
              })}
            >
              Rescan mounted folder
            </button>
          )}
        </>
      )}
    </section>
  );
}
export function Rights({ t, close }) {
  return (
    <>
      {t.source && (
        <a href={t.source} target="_blank" rel="noreferrer">
          {t.terms}
        </a>
      )}
      {t.kind === "server" && <p>{t.terms || "Private draft"}</p>}
      {t.own && !t.terms && (
        <details>
          <summary>Edit private release</summary>
          <form
            onSubmit={safeAction(async (e) => {
              e.preventDefault();
              const f = Object.fromEntries(new FormData(e.currentTarget));

              const image = f.cover;

              if (image.size > 2000000)
                throw Error("Choose an image under 2 MB");

              f.cover = image.size ? await thumbnail(image) : undefined;

              await request("credits", { ...f, id: t.id, no: Number(f.no) });
              await refresh();
              close();
              notice("Draft saved");
            })}
          >
            {["title", "artist", "album", "albumArtist", "no"].map((field) => (
              <label>
                {field}
                <input
                  name={field}
                  required
                  maxLength="240"
                  defaultValue={t[field] || (field === "no" ? 1 : t.artist)}
                />
              </label>
            ))}
            <label>
              Artwork
              <input type="file" name="cover" accept="image/jpeg,image/png" />
            </label>
            <button type="submit">Save draft</button>
          </form>
        </details>
      )}

      {t.own && (
        <button
          type="button"
          onClick={safeAction(async () => {
            const terms = t.terms
              ? ""
              : prompt(
                  "Confirm you have permission to stream to all members. Enter attribution and terms.",
                );
            if (!t.terms && !terms?.trim()) return;
            await request("publish", {
              id: t.id,
              terms,
              syndicate:
                !!terms &&
                confirm(
                  "Also authorize streaming through configured peer servers?",
                ),
            });
            await refresh();
            close();
          })}
        >
          {t.terms ? "Withdraw" : "Publish to members"}
        </button>
      )}
    </>
  );
}
export function Sync({ list }) {
  if (!me.name) return null;
  const [mixes, setMixes] = useState([]);
  const reload = async () => setMixes(await request("mixes"));
  useEffect(() => {
    reload().catch((e) => notice(e.message));
  }, []);
  if (!list)
    return (
      <>
        <button type="button" onClick={safeAction(reload)}>
          Refresh server playlists
        </button>
        {mixes.map((m) => (
          <button
            type="button"
            onClick={() => {
              const old = s.lists.find((l) => l.id === m.id);
              if (
                old &&
                !confirm(
                  "Replace the device version with server revision " +
                    m.version +
                    "?",
                )
              )
                return;
              s.lists = s.lists.filter((l) => l.id !== m.id);
              s.lists.push({ ...m.body, id: m.id, version: m.version });
              save();
              location.hash = "playlist/" + m.id;
            }}
          >
            Load {m.body.name} · {m.role} · v{m.version}
          </button>
        ))}
      </>
    );
  return (
    <>
      <button
        type="button"
        onClick={safeAction(async () => {
          if (list.entries.some((e) => e.id.startsWith("file")))
            return notice("Device-only files cannot sync");
          const body = { name: list.name, entries: list.entries };
          const op = await crypto.subtle.digest(
            "SHA-256",
            new TextEncoder().encode(JSON.stringify([list.version, body])),
          );
          const r = await request("mix", {
            id: list.id,
            op: Array.from(new Uint8Array(op))
              .map((n) => n.toString(16).padStart(2, "0"))
              .join(""),
            version: list.version || 0,
            body,
          });
          if (r.replayed)
            return notice("Already saved. Reload from My library.");
          list.version = r.version;
          save();
          await reload();
          notice("Saved to server");
        })}
      >
        Save to server
      </button>
      {mixes.some((m) => m.id === list.id && m.role === "owner") && (
        <form
          onSubmit={safeAction(async (e) => {
            e.preventDefault();
            const f = e.target.elements;
            await request("share", {
              id: list.id,
              member: f.member.value,
              role: f.role.value,
            });
            notice("Access updated");
          })}
        >
          <input
            name="member"
            placeholder="Member name"
            aria-label="Member name"
            required
          />
          <select name="role" aria-label="Access">
            <option>viewer</option>
            <option>editor</option>
            <option>remove</option>
          </select>
          <button type="submit">Update access</button>
        </form>
      )}
    </>
  );
}
export function OpenMusic() {
  return (
    <>
      <h2>Wikimedia Commons</h2>
      <p>
        Guitar solo by Leechfoot · CC0. Playing or downloading contacts
        Wikimedia directly.
      </p>
      <button
        type="button"
        onClick={() => {
          s.commons = true;
          save();
          location.hash = "release/" + commons.id;
        }}
      >
        Add open recording
      </button>
    </>
  );
}
