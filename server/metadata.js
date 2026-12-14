// Open artist metadata: MusicBrainz for identity and discography, Wikipedia
// for a short attributed extract. Every fact carries its source and
// retrieval date. No popularity, play counts or follower numbers.
import { getJson } from "./providers.js";
import { check } from "./http.js";

// MusicBrainz asks for at most one request per second per client.
const mb = (path) =>
  getJson("https://musicbrainz.org/ws/2/" + path, { gap: 1100, ttl: 86400000 });

export async function artist(name, { lang = "en" } = {}) {
  const q = String(name || "")
    .trim()
    .slice(0, 120);
  check(q.length >= 2, 400, "Type at least two characters");
  const found = await mb(
    "artist/?fmt=json&limit=1&query=" +
      encodeURIComponent(`artist:"${q.replace(/"/g, "")}"`),
  );
  const hit = found.artists?.[0];
  // Only accept a confident, exact-name match; never guess an identity.
  const same = (a) => String(a || "").toLowerCase() === q.toLowerCase();
  if (
    !hit ||
    hit.score < 95 ||
    !(same(hit.name) || hit.aliases?.some((a) => same(a.name)))
  )
    return { found: false };
  const retrieved = new Date().toISOString().slice(0, 10);
  const detail = await mb(`artist/${hit.id}?fmt=json&inc=aliases+url-rels`);
  // ponytail: first 100 release groups; page with offset for larger catalogues.
  const browse = await mb(`release-group?artist=${hit.id}&fmt=json&limit=100`);
  const groups = (browse["release-groups"] || [])
    .map((g) => ({
      id: g.id,
      title: g.title,
      type: g["primary-type"] || "Other",
      secondary: g["secondary-types"] || [],
      date: g["first-release-date"] || "",
    }))
    .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
  const wikidata = (detail.relations || [])
    .find((r) => r.type === "wikidata")
    ?.url?.resource?.split("/")
    .pop();
  let bio = null;
  if (wikidata && /^Q\d+$/.test(wikidata)) {
    try {
      const wd = await getJson(
        `https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=sitelinks&ids=${wikidata}`,
        { ttl: 86400000 },
      );
      const links = wd.entities?.[wikidata]?.sitelinks || {};
      const site = links[lang + "wiki"] || links.enwiki;
      if (site) {
        const host = site.site.replace("wiki", "") + ".wikipedia.org";
        const summary = await getJson(
          `https://${host}/api/rest_v1/page/summary/${encodeURIComponent(site.title)}`,
          { ttl: 86400000 },
        );
        if (summary.extract)
          bio = {
            text: summary.extract.slice(0, 700),
            source: summary.content_urls?.desktop?.page,
            licence: "CC BY-SA 4.0",
            licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
            via: "Wikipedia",
            retrieved,
          };
      }
    } catch {
      bio = null;
    }
  }
  return {
    found: true,
    mbid: hit.id,
    name: detail.name,
    sortName: detail["sort-name"],
    disambiguation: detail.disambiguation || "",
    type: detail.type || "",
    country: detail.country || "",
    aliases: (detail.aliases || [])
      .map((a) => ({ name: a.name, locale: a.locale }))
      .slice(0, 20),
    releaseGroups: groups,
    releaseGroupCount: browse["release-group-count"] ?? groups.length,
    bio,
    source: `https://musicbrainz.org/artist/${hit.id}`,
    licence: "CC0 (MusicBrainz core data)",
    retrieved,
  };
}
