import test from "node:test";
import assert from "node:assert/strict";
import { providers, licenceName, federated } from "../server/providers.js";

const commons = providers.find((p) => p.id === "commons");
// Authored fixture in the shape of a MediaWiki imageinfo page.
const page = (title, licence, duration = 120) => ({
  pageid: 42,
  title,
  imageinfo: [
    {
      duration,
      url: "https://upload.wikimedia.org/wikipedia/commons/a/ab/X.ogg?utm_source=x",
      descriptionurl: "https://commons.wikimedia.org/wiki/" + title,
      mime: "application/ogg",
      extmetadata: {
        LicenseShortName: { value: licence },
        LicenseUrl: { value: "https://creativecommons.org/licenses/" },
        Artist: { value: '<a href="/wiki/User:Someone">Some &amp; One</a>' },
      },
    },
  ],
});

test("Commons rights records follow the bundling policy", () => {
  const by = commons.track(page("File:Song.ogg", "CC BY-SA 4.0"));
  assert.equal(by.artist, "Some & One");
  assert.equal(
    by.url,
    "https://upload.wikimedia.org/wikipedia/commons/a/ab/X.ogg",
  );
  assert.deepEqual(
    [by.rights.ops.stream, by.rights.ops.offline, by.rights.ops.redistribute],
    [true, true, true],
  );
  assert.equal(
    by.rights.attribution,
    "Song · Some & One · CC BY-SA 4.0 · via Wikimedia Commons",
  );
  const nc = commons.track(page("File:Song.ogg", "CC BY-NC 4.0"));
  assert.equal(
    nc.rights.ops.redistribute,
    false,
    "NC streams but is never bundled",
  );
  const pd = commons.track(page("File:Song.ogg", "Public domain"));
  assert.equal(
    pd.rights.ops.redistribute,
    false,
    "jurisdiction-dependent PD is not bundled",
  );
  assert.equal(
    commons.track(page("File:Song.ogg", "All rights reserved")),
    null,
  );
  assert.equal(
    commons.track(page("File:LL-Q1 (hin)-word.wav", "CC BY 4.0")),
    null,
    "pronunciations skipped",
  );
  assert.equal(
    commons.track(page("File:Clip.ogg", "CC0", 10)),
    null,
    "short clips skipped",
  );
});

test("field recordings are not offered as music", () => {
  const bird = "File:Nycticorax nycticorax - Black-crowned Night Heron.ogg";
  assert.equal(commons.track(page(bird, "CC BY-SA 4.0")), null);
  assert.equal(
    commons.track(page("File:Robin XC497154.mp3", "CC BY 4.0")),
    null,
  );
  assert.ok(commons.track(page("File:Jazz at the park.ogg", "CC BY 4.0")));
});

test("licence URLs map to short names", () => {
  assert.equal(
    licenceName("http://creativecommons.org/licenses/by-sa/3.0/"),
    "CC BY-SA 3.0",
  );
  assert.equal(
    licenceName("https://creativecommons.org/publicdomain/zero/1.0/"),
    "CC0",
  );
  assert.equal(licenceName("https://example.org/"), "");
});

test("Jamendo items never allow offline copies, and need the owner's key", async () => {
  const jamendo = providers.find((p) => p.id === "jamendo");
  delete process.env.JAMENDO_CLIENT_ID;
  assert.equal(jamendo.configured(), false);
  process.env.JAMENDO_CLIENT_ID = "abcd1234";
  const real = globalThis.fetch;
  // Authored fixture in the documented response shape.
  globalThis.fetch = async () =>
    Response.json({
      results: [
        {
          id: "7",
          name: "Fixture",
          artist_name: "Fixture Artist",
          album_name: "Album",
          duration: 200,
          audio: "https://prod-1.storage.jamendo.com/?trackid=7",
          image: "https://usercontent.jamendo.com/x.jpg",
          shareurl: "https://www.jamendo.com/track/7",
          license_ccurl: "http://creativecommons.org/licenses/by/3.0/",
        },
      ],
    });
  try {
    const [t] = await jamendo.search("fixture");
    assert.equal(t.rights.licence, "CC BY 3.0");
    assert.equal(t.offline, false);
    assert.equal(t.rights.ops.offline, false);
    assert.equal(t.rights.ops.cache, false);
  } finally {
    globalThis.fetch = real;
    delete process.env.JAMENDO_CLIENT_ID;
  }
});

test("B09 a failing provider is reported degraded without blocking", async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new TypeError("fetch failed");
  };
  try {
    const result = await federated(
      "unique-query-for-test",
      ["commons", "archive"],
      { budget: 2000 },
    );
    assert.deepEqual(
      result.sources.map((s) => s.state),
      ["degraded", "degraded"],
    );
    assert.deepEqual(result.tracks, []);
  } finally {
    globalThis.fetch = real;
  }
});
