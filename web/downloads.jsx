import { set, del } from "idb-keyval";
import { fetchTrack } from "../shared/commons.js";
import { p, find, state as s, storageKey, notice, save } from "./player.js";
const active = new Map();
const tasks = s.tasks ?? {};
s.tasks = tasks;
for (const task of Object.values(tasks))
  if (["running", "queued"].includes(task.status)) task.status = "paused";
export function queueDownload(t) {
  if (!t.offline) return notice("No offline permission for this source");
  if (s.downloads.includes(t.id) || active.has(t.id)) return;
  tasks[t.id] = { status: "queued" };
  save();
  pump();
}
async function pump() {
  if (active.size >= 2) return;
  const id = Object.keys(tasks).find((id) => tasks[id].status === "queued");
  if (!id) return;
  const task = tasks[id],
    t = find(id);
  const controller = new AbortController();
  active.set(id, controller);
  task.status = "running";
  save();
  try {
    if (
      !navigator.onLine ||
      (s.unmetered &&
        (navigator.connection?.saveData ||
          navigator.connection?.type === "cellular"))
    ) {
      task.status = "paused";
      notice("Check connection or download preferences");
      return;
    }
    if (!t.offline) throw Error("Source unavailable");
    const estimate = await navigator.storage?.estimate?.();
    if (estimate && estimate.quota - estimate.usage < 8000000)
      throw Error("Free at least 8 MB of browser storage");
    const blob = await fetchTrack(t, controller.signal);
    controller.signal.throwIfAborted();
    await set(storageKey(id), blob);
    if (controller.signal.aborted) {
      await del(storageKey(id));
      return;
    }
    s.downloads.push(id);
    delete tasks[id];
    notice("Saved offline");
  } catch (e) {
    if (!controller.signal.aborted) {
      task.status = "failed";
      task.error = e.message;
      notice("Download failed · " + e.message);
    }
  } finally {
    active.delete(id);
    save();
    pump();
  }
}
function stop(id, pause) {
  if (pause) tasks[id].status = "paused";
  else delete tasks[id];
  active.get(id)?.abort();
  save();
}
export function DownloadButton({ t }) {
  const done = s.downloads.includes(t.id),
    task = tasks[t.id];
  if (!t.offline)
    return (
      <>
        <button type="button" disabled>
          Streaming only
        </button>
        <p class="calm">
          The licence or the source's terms do not allow offline copies.
        </p>
      </>
    );
  if (done)
    return (
      <button
        type="button"
        onClick={async () => {
          await del(storageKey(t.id));
          s.downloads = s.downloads.filter((x) => x !== t.id);
          save();
        }}
      >
        Remove download
      </button>
    );
  if (!task)
    return (
      <button type="button" onClick={() => queueDownload(t)}>
        Download
      </button>
    );
  return (
    <div class="actions">
      <span>
        {task.status} {task.error}
      </span>
      {["running", "queued"].includes(task.status) ? (
        <button type="button" onClick={() => stop(t.id, true)}>
          Pause download
        </button>
      ) : (
        <button type="button" onClick={() => queueDownload(t)}>
          Restart download
        </button>
      )}
      <button type="button" onClick={() => stop(t.id, false)}>
        Cancel download
      </button>
    </div>
  );
}
export function Transfers() {
  return (
    <>
      <label>
        <input
          type="checkbox"
          checked={!!s.unmetered}
          onChange={() => {
            s.unmetered = !s.unmetered;
            save();
          }}
        />{" "}
        Pause downloads on detected cellular or data saver networks
      </label>
      {Object.keys(tasks).map((id) => (
        <section>
          <h2>{find(id).title}</h2>
          <DownloadButton t={find(id)} />
        </section>
      ))}
    </>
  );
}
