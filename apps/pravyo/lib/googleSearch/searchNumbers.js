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

/** What the Google Search screen shows for one range, or `{ state }` when not connected. */
export async function searchNumbers(tab, now = new Date()) {
  const link = await openLink();
  if (link.state) return link;
  const range = SEARCH_RANGES[tab] || SEARCH_RANGES.month;
  const end = addDays(now.toISOString().slice(0, 10), -LATE_DAYS);
  const start = addDays(end, 1 - range.days);
  const site = `webmasters/v3/sites/${encodeURIComponent(link.site)}`;
  const ask = (dimensions, from = start, to = end, rowLimit = 10) =>
    askGoogle(link.accessToken, `${site}/searchAnalytics/query`, { startDate: from, endDate: to, dimensions, rowLimit }).then(({ rows = [] }) => rows);
  const list = (dimension) => ask([dimension]).then((rows) => rows.map((row) => ({ name: NAMES[dimension](row.keys[0]), ...numbers(row) })));

  const [[total], [before], days, searches, pages, countries, devices, { sitemap = [] }] = await Promise.all([
    ask([]), ask([], addDays(start, -range.days), addDays(start, -1)), ask(["date"], start, end, range.days),
    list("query"), list("page"), list("country"), list("device"),
    askGoogle(link.accessToken, `${site}/sitemaps`),
  ]);
  const map = sitemap.find(({ path }) => path === `${SITE_URL}/sitemap.xml`) || sitemap[0];
  return {
    state: "ready", start, end,
    total: numbers(total), before: numbers(before),
    spans: searchSpans(range, end, days),
    searches, pages, countries, devices,
    sitemap: map ? {
      readAt: map.lastDownloaded || null, errors: Number(map.errors || 0),
      pages: (map.contents || []).reduce((sum, { submitted }) => sum + Number(submitted || 0), 0),
    } : null,
  };
}

/** Whether Google shows one page in its results. */
export async function pageInGoogle(url) {
  const link = await openLink();
  if (link.state) return link;
  const { inspectionResult } = await askGoogle(link.accessToken, "v1/urlInspection/index:inspect", { inspectionUrl: url, siteUrl: link.site });
  const { verdict, coverageState = "", lastCrawlTime = null } = inspectionResult?.indexStatusResult || {};
  return { state: "ready", found: verdict === "PASS", words: coverageState, visitedAt: lastCrawlTime };
}
