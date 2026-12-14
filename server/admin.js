import { database } from "./store.js";
import { backup } from "./store.js";
import { existsSync } from "node:fs";
const [op, arg] = process.argv.slice(2);
const store = database();
if (op === "invite" && arg)
  console.log(
    "One-time sign-in code valid for 15 minutes\n" + store.invite(arg),
  );
else if (op === "revoke" && arg)
  store.tx(() => {
    for (const table of ["tickets", "sessions"])
      store.run("DELETE FROM " + table + " WHERE owner=?", arg);
  });
else if (op === "backup" && arg && !existsSync(arg))
  await backup(store.db, arg);
else throw Error("Use invite NAME, revoke NAME or backup NEW_PATH");
store.db.close();
