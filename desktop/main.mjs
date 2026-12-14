import { app, BrowserWindow, session, Menu } from "electron";
import { join } from "node:path";
import { once } from "node:events";
import { serve } from "../server/main.js";
import { database } from "../server/store.js";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
if (!app.requestSingleInstanceLock()) app.quit();
else
  app
    .whenReady()
    .then(async () => {
      const dir = app.getPath("userData");
      const config = join(dir, "port");
      process.chdir(app.getAppPath());
      const port = existsSync(config)
        ? Number(readFileSync(config, "utf8"))
        : 0;
      const server = serve({
        host: "127.0.0.1",
        port,
        store: database(dir),
        settings: { dir },
      });
      await once(server, "listening");
      writeFileSync(config, String(server.address().port));
      const origin = "http://127.0.0.1:" + server.address().port;
      session.defaultSession.setPermissionRequestHandler((wc, permission, cb) =>
        cb(false),
      );
      const win = new BrowserWindow({
        width: 1260,
        height: 860,
        minWidth: 370,
        minHeight: 450,
        show: false,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          sandbox: true,
        },
      });
      win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
      win.webContents.on("will-navigate", (e, url) => {
        if (new URL(url).origin !== origin) e.preventDefault();
      });
      Menu.setApplicationMenu(
        Menu.buildFromTemplate([
          {
            label: "Timbra",
            submenu: [
              {
                label: "Add music",
                accelerator: "CmdOrCtrl+O",
                click: () => win.loadURL(origin + "/#add"),
              },
              { role: "quit" },
            ],
          },
          { role: "editMenu" },
          { role: "viewMenu" },
        ]),
      );
      app.on("second-instance", () => {
        win.show();
        win.focus();
      });
      await win.loadURL(origin);
      if (process.env.TIMBRA_SMOKE === "1") {
        const result = await win.webContents.executeJavaScript(
          `(async()=>{const r=await fetch('/demo0.wav');const a=await new AudioContext().decodeAudioData(await r.arrayBuffer());return [document.body.innerText.includes('Try the demo'),a.duration,a.getChannelData(0).some(x=>Math.abs(x)>.1)]})()`,
        );
        console.log("Timbra desktop smoke", JSON.stringify(result));
        app.exit(result[0] && result[1] > 40 && result[2] ? 0 : 1);
      } else win.show();
      app.on("window-all-closed", () => app.quit());
      app.on("before-quit", () => server.close());
    })
    .catch((e) => {
      console.error(e);
      app.exit(1);
    });
