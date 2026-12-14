import { parseBlob } from "music-metadata";
import { tags } from "../shared/catalog.js";
import { set, del } from "idb-keyval";
import { notice, state, save, storageKey } from "./player.js";
export async function digest(blob) {
  return [
    ...new Uint8Array(
      await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()),
    ),
  ]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
export async function thumbnail(blob) {
  const bitmap = await createImageBitmap(blob, {
    resizeWidth: 180,
    resizeHeight: 180,
  });

  const c = document.createElement("canvas");
  c.width = c.height = 180;
  c.getContext("2d").drawImage(bitmap, 0, 0);
  bitmap.close();

  return c.toDataURL("image/jpeg", 0.65);
}

export async function add(files) {
  let count = 0,
    errors = 0;
  for (const f of files) {
    try {
      if (f.size > 256 * 1024 ** 2) throw Error();
      const meta = await parseBlob(f, { duration: true }),
        id = "file" + (await digest(f));
      if (state.files.some((t) => t.id === id)) continue;
      const t = tags(id, meta, f.name);
      const pic = meta.common.picture?.[0];
      if (
        pic &&
        pic.data.length < 2000000 &&
        ["image/jpeg", "image/png"].includes(pic.format)
      ) {
        const b = new Blob([pic.data], { type: pic.format });
        t.cover = await thumbnail(b).catch(() => undefined);
      }
      await set(storageKey(id), f);
      state.files.push({ ...t, kind: "file" });
      count++;
      save();
    } catch {
      errors++;
    }
  }
  notice(
    count +
      " added · " +
      (files.length - count - errors) +
      " duplicates" +
      (errors
        ? " · " + errors + " failed. Check audio format and 256 MiB limit."
        : ""),
  );
  location.hash = "library";
}
export async function remove(t) {
  await del(storageKey(t.id));
  state.files = state.files.filter((x) => x.id !== t.id);
  save();
}
