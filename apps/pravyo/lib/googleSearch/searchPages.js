import SearchPage from "@pravyo/db/models/SearchPage";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { openLink, SITE_URL } from "@/lib/googleSearch/googleLink";
import { auditPage } from "@/lib/googleSearch/pageAudit";
import { canMeasure, measureSpeed } from "@/lib/googleSearch/pageSpeed";
import { pageInGoogle } from "@/lib/googleSearch/searchNumbers";

const pathOf = (url) => new URL(url).pathname.replace(/(.)\/$/, "$1");
// `urls`: every address of the sitemap, which the routes hand over.

/** The page as the screen gets it: its links stay here. */
const shown = ({ url, google = null, googleAt = null, lostAt = null, audit = null, auditAt = null, speed = null }) => {
  const { links, ...found } = audit || {};
  return { url, google, googleAt, lostAt, audit: links ? found : null, auditAt, speed };
};

/** Every public page with its last check. `alone`: no other public page links to it. */
export async function searchPages(urls) {
  const [{ state = "ready", site = null }, saved] = await Promise.all([openLink(), SearchPage.find({ url: { $in: urls } }).lean()]);
  const byUrl = new Map(saved.map((page) => [page.url, page]));
  const linked = new Set(saved.flatMap(({ url, audit }) => (audit?.links || []).filter((link) => link !== pathOf(url))));
  const allRead = urls.every((url) => byUrl.get(url)?.audit);
  return {
    state, site, canMeasure: canMeasure(),
    pages: urls.map((url) => ({ ...shown(byUrl.get(url) || { url }), alone: allRead && url !== SITE_URL && !linked.has(pathOf(url)) })),
  };
}

function known(url, urls) {
  if (!urls.includes(url)) throw new APIError("Choose a public page of Praavyo.", 400, "UNKNOWN_PAGE");
}

const save = (url, $set, $unset = {}) => SearchPage.findOneAndUpdate({ url }, { $set, $unset }, { upsert: true, new: true, lean: true });

async function readPage(url) {
  const began = Date.now();
  try {
    const response = await fetch(url, { cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(12000) });
    const html = await response.text();
    return auditPage({ url, status: response.status, ms: Date.now() - began, html });
  } catch {
    return auditPage({ url, status: 0, ms: Date.now() - began, html: "" });
  }
}

/** Opens one page as a visitor who is not signed in, asks Google about it, and keeps both answers. */
export async function checkPage(url, urls) {
  known(url, urls);
  const [audit, google, before] = await Promise.all([readPage(url), pageInGoogle(url), SearchPage.findOne({ url }).select("google").lean()]);
  const now = new Date();
  if (google.state !== "ready") return shown(await save(url, { audit, auditAt: now }));
  const { state: _state, ...answer } = google;
  const lost = !answer.found && before?.google?.found;
  return shown(await save(url, { audit, auditAt: now, google: answer, googleAt: now, ...(lost && { lostAt: now }) }, answer.found ? { lostAt: 1 } : {}));
}

export async function checkSpeed(url, device, urls) {
  known(url, urls);
  if (!canMeasure()) throw new APIError("The server does not have PAGESPEED_API_KEY yet.", 409, "NOT_SET_UP");
  const kind = device === "computer" ? "computer" : "phone";
  return shown(await save(url, { [`speed.${kind}`]: { ...(await measureSpeed(url, kind)), at: new Date() } }));
}

const open = (url) => fetch(url, { cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(12000) }).catch(() => null);
const MOST_LINKS = 80;

/** The things that hold for the whole site, and links on public pages that lead nowhere. */
export async function checkSite(urls) {
  const saved = await SearchPage.find({ url: { $in: urls } }).select("url audit.links").lean();
  const from = new Map();
  for (const { url, audit } of saved) for (const link of audit?.links || []) from.set(link, [...(from.get(link) || []), url]);
  const listed = new Set(urls.map(pathOf));
  const others = [...from.keys()].filter((link) => !listed.has(link)).slice(0, MOST_LINKS);
  const host = new URL(SITE_URL).hostname;
  const bare = host.replace(/^www\./, "");
  const goesHome = (answer) => Boolean(answer && answer.status >= 300 && answer.status < 400 && answer.headers.get("location")?.startsWith("https://"));
  const text = async (answer) => (answer?.status === 200 ? answer.text() : "");

  const links = [];
  const queue = [...others];
  const [[robots, map, nowhere, short, plain]] = await Promise.all([
    Promise.all([open(`${SITE_URL}/robots.txt`).then(text), open(`${SITE_URL}/sitemap.xml`).then(text), open(`${SITE_URL}/this-page-does-not-exist`), open(`https://${bare}/`), open(`http://${host}/`)]),
    ...Array.from({ length: 8 }, async () => {
      while (queue.length) {
        const link = queue.shift();
        const answer = await open(`${SITE_URL}${link}`);
        if (answer && answer.status >= 400) links.push({ link, from: from.get(link).slice(0, 5) });
      }
    }),
  ]);
  return {
    checks: [
      { name: "Google may read the site", ok: Boolean(robots) && !/^disallow:\s*\/\s*$/im.test(robots), fix: "The robots.txt file does not open, or keeps Google out." },
      { name: "Google is told where the sitemap is", ok: /^sitemap:/im.test(robots), fix: "The robots.txt file does not name the sitemap." },
      { name: "The sitemap opens", ok: map.includes("<loc>"), fix: "The sitemap does not open, or is empty." },
      { name: `${bare} leads to ${host}`, ok: goesHome(short), fix: "Without this, Google sees two copies of the site." },
      { name: "The site is always secure", ok: goesHome(plain), fix: "An address with http:// has to lead to https://." },
      { name: "A wrong address says “not found”", ok: nowhere?.status === 404, fix: "Without this, Google may keep empty pages." },
      { name: "No link leads nowhere", ok: !links.length, fix: "These links have to be repaired." },
    ],
    links,
  };
}
