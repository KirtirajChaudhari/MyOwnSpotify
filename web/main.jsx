import { Devices } from "./live.jsx";
import { Picks, Stats, Preferences } from "./listening.jsx";
import { commons } from "../shared/commons.js";
import { Rights, Account, Sync, refresh, Words, OpenMusic } from "./extra.jsx";
import {
  queueDownload as download,
  DownloadButton,
  Transfers,
} from "./downloads.jsx";
import { render } from "preact";
import { useEffect, useState } from "preact/hooks";
import {
  AudioLines,
  House,
  Library,
  Heart,
  Search,
  History,
  Download,
  Settings2,
  Plus,
  ListMusic,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  ListEnd,
  ListPlus,
  ChevronUp,
  ChevronDown,
  X,
  SlidersHorizontal,
  MonitorSpeaker,
  Disc3,
  MoreHorizontal,
  ArrowRight,
} from "lucide-preact";
import { demos, starter, release } from "../shared/catalog.js";
import { arrange } from "../shared/shelves.js";
import {
  Credit,
  SourceSettings,
  SourceStates,
  WhereFrom,
  BringHistory,
  ArtistInfo,
  sourceName,
  useOnline,
} from "./catalogue.jsx";
import { search, lyrics, fold } from "../shared/find.js";
import {
  state as s,
  me,
  p,
  current,
  find,
  play,
  load,
  command,
  toggle,
  volume,
  seek,
  effects,
  frequencies,
  notice,
  save,
  isSample,
} from "./player.js";
import { add, remove } from "./files.js";
import "./style.css";
const go = (page, id = "") => {
  location.hash = page + (id ? "/" + encodeURIComponent(id) : "");
};
const time = (n) =>
  Math.floor((n || 0) / 60) +
  ":" +
  String(Math.floor(n || 0) % 60).padStart(2, "0");
const flip = (list, id) => {
  const i = list.indexOf(id);
  i < 0 ? list.push(id) : list.splice(i, 1);
  save();
};
const uid = () => crypto.randomUUID();
const origins = {
  file: "On this device",
  starter: "Starter collection",
  server: "Your server",
  peer: "Shared server",
  demo: "Developer sample",
  commons: "Wikimedia Commons",
};
const origin = (t) =>
  t.kind === "open" ? sourceName(t.provider) : origins[t.kind] || "Unavailable";
const indian = [
  "Hindi",
  "Marathi",
  "Tamil",
  "Bhojpuri",
  "Gujarati",
  "Santali",
  "Bengali",
  "Kannada",
  "Telugu",
  "Malayalam",
  "Punjabi",
];
const routes = [
  ["home", "Home", House],
  ["search", "Search", Search],
  ["library", "My library", Library],
  ["likes", "Liked songs", Heart],
  ["downloads", "Downloads", Download],
  ["history", "History", History],
];
let query = "",
  filter = "",
  limit = 50,
  dialog = null,
  importer,
  folder,
  order = "library",
  libraryQuery = "";
function modal(node) {
  dialog = node;
  p.refresh();
}
function Btn({
  icon: I,
  label,
  on,
  active,
  children,
  kind = "",
  disabled = false,
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      class={kind + (active ? " active" : "")}
      onClick={on}
      disabled={disabled}
    >
      {I && (
        <I size={19} fill={active && I === Heart ? "currentColor" : "none"} />
      )}{" "}
      {children}
    </button>
  );
}
// No artwork: a generated monogram tinted from the artist name, never a
// stock image. Unknown tracks keep the neutral disc.
function Cover({ t }) {
  if (t.cover) return <img alt="" src={t.cover} />;
  if (!t.artist || t.title === "Unavailable")
    return (
      <span class="placeholder">
        <Disc3 />
      </span>
    );
  let hue = 0;
  for (const ch of t.artist + t.title)
    hue = (hue * 31 + ch.codePointAt(0)) % 360;
  const initials = [...t.title.trim()][0] + ([...t.artist.trim()][0] || "");
  return (
    <span
      class="placeholder monogram"
      style={{ "--hue": hue }}
      aria-hidden="true"
      dir="auto"
    >
      {initials.toUpperCase()}
    </span>
  );
}
function Like({ t }) {
  return (
    <Btn
      icon={Heart}
      label={"Like " + t.title}
      active={s.likes.includes(t.id)}
      on={() => flip(s.likes, t.id)}
    />
  );
}
function addList(items = []) {
  modal(
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const name = e.currentTarget.elements.namedItem("title").value.trim();
        if (!name) return;
        const list = {
          name,
          id: uid(),
          entries: items.map((id) => ({ id, uid: uid() })),
        };
        s.lists.push(list);
        save();
        modal(null);
        go("playlist", list.id);
      }}
    >
      <h2>New playlist</h2>
      <input
        name="title"
        placeholder="Playlist name"
        aria-label="Playlist name"
        required
        maxLength="100"
      />
      <button type="submit" class="primary">
        Save playlist
      </button>
    </form>,
  );
}
function choose(t) {
  modal(
    <>
      <h2>Add to playlist</h2>
      {s.lists.map((l) => (
        <button
          type="button"
          key={l.id}
          onClick={() => {
            l.entries.push({ id: t.id, uid: uid() });
            save();
            modal(null);
            notice("Saved to " + l.name);
          }}
        >
          {l.name}
        </button>
      ))}
      <button type="button" onClick={() => addList([t.id])}>
        <Plus /> New playlist
      </button>
    </>,
  );
}
function options(t) {
  modal(() => (
    <>
      <h2>{t.title}</h2>
      <small>
        {t.format || "Unavailable"} · {origin(t)}
      </small>
      <Credit t={t} />
      <button
        type="button"
        onClick={() => {
          modal(null);
          go("release", t.id);
        }}
      >
        View release
      </button>
      <button
        type="button"
        onClick={() => {
          modal(null);
          go("artist", t.artist);
        }}
      >
        View artist
      </button>
      <button
        type="button"
        onClick={() => {
          modal(null);
          command("insert", t.id);
        }}
      >
        <ListEnd />
        Play next
      </button>
      <button
        type="button"
        onClick={() => {
          modal(null);
          command("append", t.id);
        }}
      >
        <ListPlus />
        Add to queue
      </button>
      <button type="button" onClick={() => choose(t)}>
        Add to playlist
      </button>
      <Rights t={t} close={() => modal(null)} />
      {t.kind !== "file" && <DownloadButton t={t} />}
      {t.kind === "file" && (
        <button
          type="button"
          onClick={() => {
            remove(t);
            modal(null);
          }}
        >
          Remove device copy
        </button>
      )}
    </>
  ));
}
function Rows({ tracks, list, queue = false }) {
  if (!tracks.length) return <p>No tracks here yet.</p>;
  return (
    <div class="rows">
      {tracks.slice(0, limit).map((t, i) => {
        const playing = queue ? s.q.index === i : current() === t.id;
        function change(action) {
          if (queue) return command(action, i);
          const a = list.entries;
          const [item] = a.splice(i, 1);
          if (action !== "remove")
            a.splice(i + (action === "up" ? -1 : 1), 0, item);
          save();
        }
        return (
          <div
            class={"row" + (playing ? " selected" : "")}
            key={
              queue ? s.q.items[i].uid : list ? list.entries[i].uid : t.id + i
            }
          >
            <button
              type="button"
              aria-label={"Play " + t.title + " " + t.artist}
              class="track"
              onClick={() =>
                queue
                  ? command("select", i)
                  : play(
                      tracks.map((x) => x.id),
                      i,
                    )
              }
            >
              <Cover t={t} />
              <span>
                <b dir="auto">{t.title}</b> <small dir="auto">{t.artist}</small>
                {s.downloads.includes(t.id) && (
                  <span class="badge" aria-hidden="true">
                    <Download size={12} />
                  </span>
                )}
              </span>
            </button>
            <button
              type="button"
              class="album"
              onClick={() => go("release", t.id)}
            >
              {t.album}
            </button>
            <small class="length">{time(t.duration)}</small>
            {queue || list ? (
              <>
                <Btn
                  icon={ChevronUp}
                  label="Move up"
                  disabled={!i}
                  on={() => change("up")}
                />
                <Btn
                  icon={ChevronDown}
                  label="Move down"
                  disabled={i === tracks.length - 1}
                  on={() => change("down")}
                />
                <Btn
                  icon={X}
                  label="Remove entry"
                  on={() => change("remove")}
                />
              </>
            ) : (
              <>
                <Like t={t} />
                <Btn
                  icon={ListEnd}
                  label={"Play next " + t.title}
                  on={() => command("insert", t.id)}
                />
                <Btn
                  icon={ListPlus}
                  label={"Save " + t.title + " to playlist"}
                  on={() => choose(t)}
                />
              </>
            )}
            <Btn
              icon={MoreHorizontal}
              label={"Options " + t.title}
              on={() => options(t)}
            />
          </div>
        );
      })}
      {tracks.length > limit && (
        <button
          type="button"
          onClick={() => {
            limit += 50;
            p.refresh();
          }}
        >
          Show more
        </button>
      )}
    </div>
  );
}
function Header({ title, children }) {
  return (
    <div class="heading">
      <h2>{title}</h2>
      {children}
    </div>
  );
}
function Cards({ tracks }) {
  return (
    <div class="cards">
      {tracks.map((t) => (
        <button type="button" key={t.id} onClick={() => go("release", t.id)}>
          <Cover t={t} />
          <b>{t.album}</b>
          <small>{t.artist}</small>
        </button>
      ))}
    </div>
  );
}
function Mixer() {
  return (
    <>
      <h2>Equalizer</h2>
      {!window.AudioContext ? (
        <p>Web Audio unavailable on this device</p>
      ) : (
        <>
          <div class="actions">
            {Object.entries({
              Bypass: null,
              Flat: [0, 0, 0, 0, 0, 0, 0],
              Bass: [-1, 5, 2, -1, 0, 1, 0],
            }).map(([label, v]) => (
              <button
                type="button"
                onClick={() => {
                  s.enabled = !!v;
                  if (v) s.eq = v;
                  effects();
                  save();
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <p>{s.enabled ? "Active · automatic headroom" : "Bypassed"}</p>
          {["Preamp", ...frequencies.map((f) => f + " Hz")].map((f, i) => (
            <label class="fader">
              {f}
              <input
                type="range"
                min="-12"
                max={i ? 12 : 0}
                value={s.eq[i]}
                onInput={(e) => {
                  s.eq[i] = +e.target.value;
                  s.enabled = true;
                  effects();
                  save();
                }}
              />
              {s.eq[i]} dB
            </label>
          ))}
        </>
      )}
    </>
  );
}
function Footer() {
  const t = find(current()),
    q = s.q,
    d = p.duration || t.duration || 0;
  return (
    <footer>
      <div class="left">
        <button type="button" class="track" onClick={() => go("now")}>
          <Cover t={t} />
          <span>
            <b>{current() ? t.title : "Choose music"}</b>
            <small>{current() ? t.artist : "Queue empty"}</small>
          </span>
        </button>
        {current() && <Like t={t} />}
      </div>
      <div class="controls">
        <div class="transport">
          <Btn
            icon={Shuffle}
            active={q.shuffle}
            label="Shuffle"
            on={() => command("shuffle")}
          />
          <Btn icon={SkipBack} label="Previous" on={() => command("prev")} />
          <Btn
            kind="round"
            icon={p.playing ? Pause : Play}
            label={p.playing ? "Pause" : "Play"}
            on={toggle}
          />
          <Btn icon={SkipForward} label="Next" on={() => command("next")} />
          <Btn
            active={!!q.repeat}
            icon={q.repeat === 1 ? Repeat1 : Repeat}
            label={"Repeat " + ["off", "one", "all"][q.repeat]}
            on={() => command("repeat")}
          />
        </div>
        <div class="scrub">
          {time(q.position)}
          <input
            aria-label="Seek"
            type="range"
            step=".1"
            min="0"
            max={d}
            value={q.position}
            onInput={(e) => seek(+e.target.value)}
          />
          −{time(Math.max(0, d - q.position))}
        </div>
      </div>
      <div class="tools">
        <Btn icon={SlidersHorizontal} label="Equalizer" on={() => go("eq")} />
        <Btn icon={ListMusic} label="Queue" on={() => go("queue")} />
        <Btn
          icon={s.volume ? Volume2 : VolumeX}
          label="Mute"
          on={() => {
            if (s.volume) s.previous = s.volume;
            volume(s.volume ? 0 : s.previous || 0.75);
          }}
        />
        <input
          type="range"
          min="0"
          max="1"
          step=".01"
          aria-label="Volume"
          value={s.volume}
          onInput={(e) => volume(+e.target.value)}
        />
      </div>
    </footer>
  );
}
function Online({ query }) {
  const result = useOnline(query);
  if (query.trim().length < 2) return null;
  return (
    <>
      <Header title="From open catalogues" />
      <SourceStates result={result} />
      {result.tracks.length > 0 && <Rows tracks={result.tracks} />}
    </>
  );
}
function screen(page, id) {
  const all = p.tracks,
    t = find(id || current()),
    items = s.q.items.map((e) => find(e.id)),
    list = s.lists.find((l) => l.id === id);
  const recent = [
    ...new Set(
      s.events
        .slice()
        .reverse()
        .map((e) => e.id)
        .filter((id) => s.devSamples || !isSample(id)),
    ),
  ].map(find);
  switch (page) {
    case "home":
      return (
        <>
          <section class="hero">
            <strong>
              <AudioLines size={17} /> STARTER COLLECTION
            </strong>
            <h1>Real music, ready to play</h1>
            {starter.length ? (
              <p>
                {starter.length} recordings by{" "}
                {new Set(starter.map((x) => x.artist)).size} artists ·{" "}
                {
                  new Set(
                    starter
                      .map((x) => x.language)
                      .filter((l) => l !== "Instrumental"),
                  ).size
                }{" "}
                languages plus instrumentals · Creative Commons · Curated by
                Timbra contributors
              </p>
            ) : (
              <p>
                The starter recordings are not on this device yet. Connect to
                the internet and rebuild, or add your own music.
              </p>
            )}
            <div class="actions">
              {starter.length > 0 && (
                <button
                  type="button"
                  class="light"
                  onClick={() => play(starter.map((t) => t.id))}
                >
                  <Play size={17} fill="currentColor" />
                  Play the starter collection
                </button>
              )}
              <button type="button" class="outline" onClick={() => go("add")}>
                <Plus size={18} />
                Add my music
              </button>
            </div>
            <a class="whence" href="#sources">
              Where does the music come from?
            </a>
          </section>
          {s.devSamples && (
            <>
              <Header title="Developer samples">
                <button
                  type="button"
                  onClick={() => play(demos.map((t) => t.id))}
                >
                  Play developer samples
                </button>
              </Header>
              <p class="calm">
                Synthesised test tones, not music. Turn off in Settings.
              </p>
            </>
          )}
          {arrange(
            [
              {
                title: "Continue listening",
                items: recent.slice(0, 3),
                min: 1,
                rows: "history",
              },
              {
                title: "Songs in Indian languages",
                items: starter.filter((x) => indian.includes(x.language)),
              },
              {
                title: "Instrumental",
                items: starter.filter((x) => x.language === "Instrumental"),
              },
              {
                title: "From around the world",
                items: starter.filter(
                  (x) =>
                    !indian.includes(x.language) &&
                    x.language !== "Instrumental",
                ),
              },
              {
                title: "Up next",
                items: items.slice(s.q.index + 1, s.q.index + 4),
                min: 1,
                rows: "queue",
              },
            ],
            { playable: (x) => x.title !== "Unavailable" && !x.unavailable },
          ).map((shelf) =>
            shelf.rows ? (
              <>
                <Header title={shelf.title}>
                  <button type="button" onClick={() => go(shelf.rows)}>
                    {shelf.rows === "queue" ? "Open queue" : "History"}{" "}
                    <ArrowRight size={16} />
                  </button>
                </Header>
                <Rows tracks={shelf.items} />
              </>
            ) : (
              <>
                <Header title={shelf.title} />
                <Cards tracks={shelf.items.slice(0, 10)} />
              </>
            ),
          )}
          {!all.length && (
            <button type="button" onClick={() => go("add")}>
              Add my music
            </button>
          )}
          {recent.length > 0 && <Picks />}
        </>
      );
    case "add":
      return (
        <>
          <h1>Add my music</h1>
          <p>
            Choose audio files up to 256 MiB each. Copies stay in this browser
            on this device. Nothing is uploaded.
          </p>
          <button
            type="button"
            class="primary"
            onClick={() => importer.click()}
          >
            <Plus /> Choose files
          </button>
          <button type="button" onClick={() => folder.click()}>
            Choose folder
          </button>
          <OpenMusic />
          <Account />
        </>
      );
    case "search":
      return (
        <>
          <h1>Search</h1>
          <div class="actions">
            {[
              ["", "All"],
              ["title", "Songs"],
              ["artist", "Artists"],
              ["album", "Albums"],
              ["genre", "Genres"],
            ].map(([f, label]) => (
              <button
                type="button"
                class={filter === f ? "active" : ""}
                onClick={() => {
                  filter = f;
                  p.refresh();
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {s.lists
            .filter((l) => fold(l.name).includes(fold(query)))
            .map((l) => (
              <button type="button" onClick={() => go("playlist", l.id)}>
                <ListMusic />
                {l.name}
              </button>
            ))}
          <Rows tracks={search(all, query, filter)} />
          <Online query={query} />
        </>
      );
    case "library":
      return (
        <>
          <Header title="My library">
            <button type="button" class="primary" onClick={() => go("add")}>
              Add my music
            </button>
          </Header>
          {s.lists.map((l) => (
            <button type="button" onClick={() => go("playlist", l.id)}>
              <ListMusic />
              {l.name}
            </button>
          ))}
          <button type="button" onClick={() => addList()}>
            <Plus />
            New playlist
          </button>
          {s.follows.map((a) => (
            <button type="button" onClick={() => go("artist", a)}>
              {a}
            </button>
          ))}
          <button type="button" onClick={() => go("history")}>
            History and recap
          </button>
          <button type="button" onClick={() => go("likes")}>
            Liked songs
          </button>
          <Sync />
          <div class="actions">
            <input
              type="search"
              aria-label="Filter library"
              placeholder="Filter library"
              value={libraryQuery}
              onInput={(e) => {
                libraryQuery = e.target.value;
                p.refresh();
              }}
            />
            <select
              aria-label="Sort library"
              value={order}
              onChange={(e) => {
                order = e.target.value;
                p.refresh();
              }}
            >
              {["library", "title", "artist", "album"].map((x) => (
                <option>{x}</option>
              ))}
            </select>
          </div>
          <Rows
            tracks={search(
              all.filter(
                (t) =>
                  t.kind === "file" ||
                  t.kind === "server" ||
                  t.kind === "peer" ||
                  t.kind === "commons" ||
                  s.likes.includes(t.id),
              ),
              libraryQuery,
            )
              .slice()
              .sort((a, b) =>
                order === "library" ? 0 : a[order].localeCompare(b[order]),
              )}
          />
        </>
      );
    case "release":
    case "artist": {
      const artist = page === "artist";
      const tracks = all
        .filter((x) => (artist ? x.artist === id : release(t) === release(x)))
        .sort((a, b) => a.disc - b.disc || a.no - b.no);
      if (!tracks.length)
        return artist ? (
          <>
            <section class="detail">
              <div>
                <strong>Artist</strong>
                <h1 dir="auto">{id}</h1>
                <p>Nothing by this artist can be played here yet.</p>
              </div>
            </section>
            <ArtistInfo name={id} tracks={[]} />
          </>
        ) : (
          <p>
            This release is not on this device. Reconnect or import it again.
          </p>
        );
      return (
        <>
          <section class="detail">
            <Cover t={tracks[0]} />
            <div>
              <strong>{artist ? "Artist" : "Release"}</strong>
              <h1>{artist ? id : t.album}</h1>
              {!artist && (
                <button type="button" onClick={() => go("artist", t.artist)}>
                  {t.artist}
                </button>
              )}
              <div class="actions">
                <button
                  type="button"
                  class="primary"
                  onClick={() => play(tracks.map((x) => x.id))}
                >
                  <Play size={17} />
                  {artist ? "Play artist" : "Play release"}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    for (const t of tracks) await download(t);
                  }}
                >
                  Download all
                </button>
                {artist && (
                  <button type="button" onClick={() => flip(s.follows, id)}>
                    {s.follows.includes(id) ? "Following" : "Follow"}
                  </button>
                )}
              </div>
            </div>
          </section>
          {!artist && <Credit t={t} />}
          <Rows tracks={tracks} />
          {artist && <ArtistInfo name={id} tracks={tracks} />}
        </>
      );
    }
    case "likes":
      return (
        <>
          <h1>Liked songs</h1>
          <Rows tracks={s.likes.map(find)} />
        </>
      );
    case "playlist":
      return list ? (
        <>
          <h1>{list.name}</h1>
          <Sync list={list} />
          <button
            type="button"
            onClick={async () => {
              for (const e of list.entries) await download(find(e.id));
            }}
          >
            Download playlist
          </button>
          <div class="actions">
            <button
              type="button"
              onClick={() => {
                const name = prompt("Playlist name", list.name);
                if (name?.trim()) {
                  list.name = name.trim().slice(0, 100);
                  save();
                }
              }}
            >
              Rename
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirm("Delete playlist?")) {
                  s.lists.splice(s.lists.indexOf(list), 1);
                  save();
                  go("library");
                }
              }}
            >
              Delete playlist
            </button>
          </div>
          <Rows list={list} tracks={list.entries.map((e) => find(e.id))} />
        </>
      ) : (
        <p>Playlist unavailable</p>
      );
    case "history":
      return (
        <>
          <h1>History</h1>
          <Stats />
          <button
            type="button"
            onClick={() => {
              s.events = [];
              save();
            }}
          >
            Clear history
          </button>
          <Rows tracks={recent} />
        </>
      );
    case "queue":
      return (
        <>
          <Header title="Queue">
            <button type="button" onClick={() => command("clear")}>
              Clear upcoming
            </button>
          </Header>
          <button type="button" onClick={() => addList(items.map((t) => t.id))}>
            <ListPlus /> Save queue as playlist
          </button>
          <Rows queue tracks={items} />
        </>
      );
    case "eq":
      return <Mixer />;
    case "now":
      return (
        <>
          <section class="detail">
            <Cover t={t} />
            <div>
              <strong>Now playing · {p.status}</strong>
              <h1>{t.title}</h1>
              <p>{t.artist}</p>
              <small>
                {p.format || t.format} ·{" "}
                {s.downloads.includes(t.id) ? "Downloaded" : "Direct"}
                {s.enabled ? " · EQ" : ""}
              </small>
              <div class="actions">
                <button type="button" onClick={toggle}>
                  {p.playing ? "Pause" : "Play"}
                </button>
                <button type="button" onClick={() => go("queue")}>
                  Queue
                </button>
                <button type="button" onClick={() => go("eq")}>
                  Equalizer
                </button>
              </div>
            </div>
          </section>
          <Words />
          <Devices />
        </>
      );
    case "downloads":
      return (
        <>
          <h1>Downloads</h1>
          <p>
            Complete copies on this device. Clearing browser storage removes
            them. Interrupted transfers restart from the beginning.
          </p>
          <Transfers />
          <Rows tracks={s.downloads.map(find)} />
        </>
      );
    case "settings":
      return (
        <>
          <h1>Settings</h1>
          <Account />
          <SourceSettings />
          <BringHistory />
          <Preferences />
          <h2>Streaming quality</h2>
          <p>
            Applies on the next selection when multiple versions exist.
            Downloads use original quality. Undetected networks use the
            unmetered preference.
          </p>
          {["metered", "unmeteredQuality"].map((key) => (
            <label class="fader">
              {key === "metered" ? "Metered" : "Unmetered"}{" "}
              <select
                aria-label={key === "metered" ? "Metered" : "Unmetered"}
                value={s[key] || "original"}
                onChange={(e) => {
                  s[key] = e.target.value;
                  save();
                }}
              >
                <option value="original">Original</option>
                <option value="compact">Use less data</option>
              </select>
            </label>
          ))}
          <button
            type="button"
            onClick={() => {
              s.private = !s.private;
              save();
            }}
          >
            Private listening · {s.private ? "On" : "Off"}
          </button>
          <button
            type="button"
            onClick={() => {
              s.autoplay = s.autoplay === false;
              save();
            }}
          >
            Keep playing when the queue ends ·{" "}
            {s.autoplay === false ? "Off" : "On"}
          </button>
          <button
            type="button"
            onClick={() => {
              s.normalise = s.normalise === false;
              save();
              effects();
            }}
          >
            Even out loudness (ReplayGain) ·{" "}
            {s.normalise === false ? "Off" : "On"}
          </button>
          <h2>For developers</h2>
          <button
            type="button"
            onClick={() => {
              s.devSamples = !s.devSamples;
              save();
            }}
          >
            Developer samples · {s.devSamples ? "On" : "Off"}
          </button>
          <p>
            Synthesised test tones used by automated tests. They are not music
            and stay hidden while this is off.
          </p>
          <Mixer />
        </>
      );
    case "sources":
      return <WhereFrom />;
    default:
      return (
        <button type="button" onClick={() => go("home")}>
          Return home
        </button>
      );
  }
}

function App() {
  const [, update] = useState(0);
  p.refresh = () => update((n) => n + 1);
  p.tracks = [
    ...(p.server || []),
    ...(s.commons ? [commons] : []),
    ...s.files,
    ...starter,
    ...Object.values(s.remote || {}),
    ...(s.devSamples ? demos : []),
  ];
  // Lookups still resolve hidden samples and live results, so saved playlists
  // keep their entries.
  p.index = new Map(
    [...demos, ...(p.online?.values() || []), ...p.tracks].map((t) => [
      t.id,
      t,
    ]),
  );
  const [page = "home", raw] = location.hash.slice(1).split("/");
  let id;
  try {
    id = decodeURIComponent(raw || "");
  } catch {
    id = "";
  }
  useEffect(() => {
    window.onhashchange = () => {
      limit = 50;
      modal(null);
      window.scrollTo(0, 0);
    };
    window.onkeydown = (e) => {
      if (e.key === "Escape") modal(null);
      if (e.target === document.body && e.code === "Space") {
        e.preventDefault();
        toggle();
      }
    };
    if ("serviceWorker" in navigator)
      navigator.serviceWorker
        .register("/sw.js")
        .catch(() => notice("Offline shell unavailable"));
    refresh()
      .then(() => load())
      .catch(() => notice("Reconnect to refresh server library"));
  }, []);
  return (
    <>
      <aside>
        <a class="brand" href="#home">
          <AudioLines size={32} strokeWidth={3} />
          Timbra
        </a>
        <nav>
          {routes.map(([key, name, I]) => (
            <Btn
              key={key}
              label={name}
              active={(page || "home") === key}
              icon={I}
              on={() => {
                go(key);
                if (key === "search") document.querySelector("#search").focus();
              }}
            >
              {name}
            </Btn>
          ))}
        </nav>
        <div class="side">
          <div class="heading">
            <strong>PLAYLISTS</strong>
            <Btn label="New playlist" icon={Plus} on={() => addList()} />
          </div>
          {s.lists.map((l) => (
            <Btn
              label={l.name}
              icon={ListMusic}
              on={() => go("playlist", l.id)}
            >
              {l.name}
            </Btn>
          ))}
          {!s.lists.length && (
            <button type="button" onClick={() => addList()}>
              <ListPlus size={18} />
              Create playlist
            </button>
          )}
        </div>
        <Btn
          kind="settings"
          label="Settings"
          icon={Settings2}
          on={() => go("settings")}
        >
          Settings
        </Btn>
      </aside>
      <main>
        <header>
          <label class="search">
            <Search size={19} />
            <input
              id="search"
              type="search"
              maxLength="120"
              placeholder="Search songs, artists, albums…"
              aria-label="Search music"
              defaultValue={query}
              onInput={(e) => {
                const v = e.target.value;
                clearTimeout(p.debounce);
                p.debounce = setTimeout(() => {
                  query = v;
                  limit = 50;
                  go("search");
                  p.refresh();
                }, 120);
              }}
            />
          </label>
          <button type="button" class="device" onClick={() => go("now")}>
            <MonitorSpeaker size={18} /> This device
          </button>
          <button
            type="button"
            class="avatar"
            aria-label="Profile settings"
            onClick={() => go("settings")}
          >
            {me.name?.[0].toUpperCase() || "G"}
          </button>
        </header>
        {screen(page || "home", id)}
      </main>
      <input
        ref={(e) => (importer = e)}
        hidden
        multiple
        type="file"
        accept="audio/*"
        onChange={(e) => {
          add([...e.target.files]);
          e.target.value = "";
        }}
      />
      <input
        type="file"
        hidden
        multiple
        ref={(el) => {
          folder = el;
          if (el) el.webkitdirectory = true;
        }}
        onChange={(e) => {
          add([...e.target.files]);
          e.target.value = "";
        }}
      />
      <Footer />
      {(p.notice || ["failed", "buffering"].includes(p.status)) && (
        <div role="status" class="toast">
          {p.notice || p.status}
          {p.status === "failed" && (
            <button type="button" onClick={() => load(true)}>
              Retry
            </button>
          )}
        </div>
      )}
      {dialog && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => modal(null)}
        >
          <Btn kind="close" icon={X} label="Close" on={() => modal(null)} />
          {typeof dialog === "function" ? dialog() : dialog}
        </dialog>
      )}
    </>
  );
}
render(<App />, document.getElementById("app"));
