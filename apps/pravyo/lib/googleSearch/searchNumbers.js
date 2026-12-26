import { askGoogle, openLink, SITE_URL } from "@/lib/googleSearch/googleLink";
import { pageName, SEARCH_RANGES } from "@/lib/googleSearch/ranges";
import { addDays } from "@/lib/shared/periods";

/** Google finishes a day's numbers about three days later. */
const LATE_DAYS = 3;
const COUNTRIES = { npl: "Nepal", ind: "India", usa: "United States", gbr: "United Kingdom", aus: "Australia", can: "Canada", are: "UAE", qat: "Qatar", sau: "Saudi Arabia", kwt: "Kuwait", mys: "Malaysia", jpn: "Japan", kor: "South Korea", chn: "China", bgd: "Bangladesh", btn: "Bhutan", pak: "Pakistan", lka: "Sri Lanka", sgp: "Singapore", deu: "Germany", fra: "France", zzz: "Not known" };
const DEVICES = { MOBILE: "Phone", DESKTOP: "Computer", TABLET: "Tablet" };

const NAMES = { country: (code) => COUNTRIES[code] || code.toUpperCase(), device: (kind) => DEVICES[kind] || kind, page: pageName, query: String };
const numbers = ({ clicks = 0, impressions = 0, ctr = 0, position = 0 } = {}) => ({ clicks, impressions, ctr, position: impressions ? position : null });

/** Every bar of the range, oldest first; a day Google does not mention had 0. */
export function searchSpans({ days, bar }, end, rows = []) {
  const byDay = new Map(rows.map((row) => [row.keys[0], row]));
  const length = bar === "week" ? 7 : 1;
  return Array.from({ length: days / length }, (_, at) => {
    const start = addDays(end, at * length - days + 1);
    const found = Array.from({ length }, (_, day) => byDay.get(addDays(start, day))).filter(Boolean);
    const sum = (key) => found.reduce((total, row) => total + row[key], 0);
    return { start, end: addDays(start, length - 1), clicks: sum("clicks"), impressions: sum("impressions") };
  });
}

const ROWS = 250;
const SHOWN = 50;
/** On the first pages, but not at the top: the easiest to move up. */
const isClose = ({ position, impressions }) => impressions >= 3 && position >= 4 && position <= 20;

/** What the Performance tab shows for one range, or `{ state }` when not connected. */
export async function searchNumbers(chosen, now = new Date()) {
  const link = await openLink();
  if (link.state) return link;
  const name = Object.hasOwn(SEARCH_RANGES, chosen || "") ? chosen : "month";
  const range = SEARCH_RANGES[name];
  const end = addDays(now.toISOString().slice(0, 10), -LATE_DAYS);
  const start = addDays(end, 1 - range.days);
  const site = `webmasters/v3/sites/${encodeURIComponent(link.site)}`;
  const ask = (dimensions, from = start, to = end, rowLimit = 10) =>
    askGoogle(link.accessToken, `${site}/searchAnalytics/query`, { startDate: from, endDate: to, dimensions, rowLimit }).then(({ rows = [] }) => rows);
  const list = (dimension, from, to) => ask([dimension], from, to, ROWS).then((rows) => rows.map((row) => ({ name: NAMES[dimension](row.keys[0]), ...numbers(row) })));
  const [oldStart, oldEnd] = [addDays(start, -range.days), addDays(start, -1)];
  /** With the place each had before. */
  const compared = async (dimension) => {
    const [rows, old] = await Promise.all([list(dimension), list(dimension, oldStart, oldEnd)]);
    const places = new Map(old.map(({ name, position }) => [name, position]));
    return rows.map((row) => ({ ...row, was: places.get(row.name) ?? null }));
  };

  const [[total], [before], days, searches, pages, countries, devices, { sitemap = [] }] = await Promise.all([
    ask([]), ask([], oldStart, oldEnd), ask(["date"], start, end, range.days),
    compared("query"), compared("page"), list("country"), list("device"),
    askGoogle(link.accessToken, `${site}/sitemaps`),
  ]);
  const map = sitemap.find(({ path }) => path === `${SITE_URL}/sitemap.xml`) || sitemap[0];
  return {
    state: "ready", range: name, start, end,
    total: numbers(total), before: numbers(before),
    spans: searchSpans(range, end, days),
    searches: searches.slice(0, SHOWN), pages: pages.slice(0, SHOWN), countries: countries.slice(0, SHOWN), devices,
    close: searches.filter(isClose).sort((a, b) => b.impressions - a.impressions).slice(0, 10),
    unclicked: pages.filter(({ clicks, impressions }) => !clicks && impressions >= 10).sort((a, b) => b.impressions - a.impressions).slice(0, 10),
    sitemap: map ? {
      readAt: map.lastDownloaded || null, sentAt: map.lastSubmitted || null, errors: Number(map.errors || 0), warnings: Number(map.warnings || 0),
      pages: (map.contents || []).reduce((sum, { submitted }) => sum + Number(submitted || 0), 0),
    } : null,
  };
}

/** Whether Google shows one page in its results. */
export async function pageInGoogle(url) {
  const link = await openLink();
  if (link.state) return link;
  const { inspectionResult } = await askGoogle(link.accessToken, "v1/urlInspection/index:inspect", { inspectionUrl: url, siteUrl: link.site });
  const { verdict, coverageState = "", lastCrawlTime = null, googleCanonical = "", userCanonical = "", referringUrls = [] } = inspectionResult?.indexStatusResult || {};
  const extras = inspectionResult?.richResultsResult?.detectedItems || [];
  const same = (address) => !address || address.replace(/\/$/, "") === url.replace(/\/$/, "");
  return {
    state: "ready", found: verdict === "PASS", words: coverageState, visitedAt: lastCrawlTime,
    // Another page that Google shows instead, and the address our page gave when Google last came.
    instead: same(googleCanonical) ? "" : googleCanonical,
    gave: same(userCanonical) ? "" : userCanonical,
    through: referringUrls.slice(0, 5),
    extras: extras.map(({ richResultType }) => richResultType),
    faults: [...new Set(extras.flatMap(({ items = [] }) => items.flatMap(({ issues = [] }) => issues.map(({ issueMessage }) => issueMessage))))].slice(0, 10),
    link: inspectionResult?.inspectionResultLink || "",
  };
}
