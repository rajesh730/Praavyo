/** Super Admin → Google Search: connecting safely, and what the numbers say. */
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { role: "SUPER_ADMIN", calendarPreference: "AD" } } }) }));
jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: jest.fn() }) }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/app/sitemap", () => ({ __esModule: true, default: jest.fn(async () => [{ url: "https://www.praavyo.com" }, { url: "https://www.praavyo.com/schools" }]) }));
jest.mock("@pravyo/db/models/SearchPage", () => ({ __esModule: true, default: { find: jest.fn(), findOne: jest.fn(), findOneAndUpdate: jest.fn(async (where, { $set }) => ({ ...where, ...$set })) } }));
jest.mock("@pravyo/db/models/GoogleSearchLink", () => ({ __esModule: true, default: { findOne: jest.fn(), updateOne: jest.fn(), findOneAndDelete: jest.fn() } }));

import { getServerSession } from "next-auth";
import GoogleSearchLink from "@pravyo/db/models/GoogleSearchLink";
import { DELETE, GET as numbersRoute } from "@/app/api/admin/google-search/route";
import { GET as connectRoute } from "@/app/api/admin/google-search/connect/route";
import { GET as callbackRoute } from "@/app/api/admin/google-search/callback/route";
import { GET as pagesRoute, POST as checkRoute } from "@/app/api/admin/google-search/pages/route";
import { GET as siteRoute } from "@/app/api/admin/google-search/site/route";
import { POST as speedRoute } from "@/app/api/admin/google-search/speed/route";
import SearchPage from "@pravyo/db/models/SearchPage";
import SearchOverview from "@/components/admin/SearchOverview";
import SearchPages from "@/components/admin/SearchPages";
import SearchSpeed, { SpeedResult } from "@/components/admin/SearchSpeed";
import { reasonOf } from "@/lib/googleSearch/indexReasons";
import { readSpeed } from "@/lib/googleSearch/pageSpeed";
import { staleUrls } from "@/lib/client/useSearchPages";
import { ConnectGoogle, SearchNumbers } from "@/components/admin/GoogleSearchPanel";
import { ADMIN_NAV_LINKS } from "@/components/navigation/appNavigation";
import { chooseSite, seal, unseal } from "@/lib/googleSearch/googleLink";
import { searchTab } from "@/lib/googleSearch/ranges";
import { searchSpans } from "@/lib/googleSearch/searchNumbers";
import { draw, linkTo, words } from "../helpers/drawnScreen";

const BASE = "https://www.praavyo.com/api/admin/google-search";
const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
const saved = (link) => GoogleSearchLink.findOne.mockReturnValue({ lean: async () => link });
const google = (answers) => {
  global.fetch = jest.fn(async (url, options) => {
    const [, answer] = Object.entries(answers).find(([part]) => String(url).includes(part)) || [];
    if (!answer) throw new Error(`Not expected: ${url}`);
    const { status = 200, ...body } = typeof answer === "function" ? answer(url, options) : answer;
    return new Response(JSON.stringify(body), { status });
  });
};
const comeBack = (query, cookie = "google-search-state=abc123") => callbackRoute(new Request(`${BASE}/callback?${query}`, { headers: { cookie } }));

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
  process.env.GOOGLE_SEARCH_CLIENT_ID = "client";
  process.env.GOOGLE_SEARCH_CLIENT_SECRET = "secret-1";
  getServerSession.mockResolvedValue({ user: { id: "6aebb7be2854d61f3b46d4e7", role: "SUPER_ADMIN" } });
});

describe("connecting", () => {
  it("is only for Super Admin", async () => {
    for (const [session, status] of [[null, 401], [{ user: { id: "1", role: "SCHOOL_ADMIN" } }, 403]]) {
      getServerSession.mockResolvedValue(session);
      for (const route of [numbersRoute, DELETE, connectRoute, callbackRoute, pagesRoute, checkRoute, siteRoute, speedRoute]) expect((await route(new Request(BASE))).status).toBe(status);
    }
  });

  it("asks Google only to read, and remembers which request it was", async () => {
    const response = await connectRoute(new Request(`${BASE}/connect`));
    const asked = new URL(response.headers.get("location"));
    expect(asked.searchParams.get("scope")).toBe(SCOPE);
    expect(asked.searchParams.get("redirect_uri")).toBe(`${BASE}/callback`);
    expect(asked.searchParams.get("access_type")).toBe("offline");
    expect(response.headers.get("set-cookie")).toContain(`google-search-state=${asked.searchParams.get("state")}`);
    expect(response.headers.get("set-cookie")).toMatch(/HttpOnly/i);
    expect(asked.href).not.toContain("secret-1");
  });

  it("keeps the permission encrypted, for the whole domain", async () => {
    google({ "oauth2.googleapis.com/token": { access_token: "a", refresh_token: "lasting", scope: SCOPE }, "v3/sites": { siteEntry: [{ siteUrl: "https://www.praavyo.com/", permissionLevel: "siteOwner" }, { siteUrl: "sc-domain:praavyo.com", permissionLevel: "siteOwner" }] } });
    expect((await comeBack("code=c&state=abc123")).headers.get("location")).toBe("https://www.praavyo.com/admin/google-search");
    const [[, { $set }]] = GoogleSearchLink.updateOne.mock.calls;
    expect($set.site).toBe("sc-domain:praavyo.com");
    expect($set.sealedToken).not.toContain("lasting");
    expect(unseal($set.sealedToken)).toBe("lasting");
  });

  it("refuses an answer it did not ask for", async () => {
    google({});
    for (const [query, cookie] of [["code=c&state=other", undefined], ["code=c&state=abc123", ""], ["code=c", undefined]]) {
      expect((await comeBack(query, cookie)).headers.get("location")).toContain("problem=failed");
    }
    expect((await comeBack("error=access_denied&state=abc123")).headers.get("location")).toContain("problem=refused");
    expect(global.fetch).not.toHaveBeenCalled();
    expect(GoogleSearchLink.updateOne).not.toHaveBeenCalled();
  });

  it("says when the box was not ticked, or the account does not have the site", async () => {
    google({ "oauth2.googleapis.com/token": { access_token: "a", refresh_token: "r", scope: "openid" } });
    expect((await comeBack("code=c&state=abc123")).headers.get("location")).toContain("problem=unticked");
    google({ "oauth2.googleapis.com/token": { access_token: "a", refresh_token: "r", scope: SCOPE }, "v3/sites": {} });
    expect((await comeBack("code=c&state=abc123")).headers.get("location")).toContain("problem=no-site");
    expect(chooseSite([{ siteUrl: "sc-domain:praavyo.com", permissionLevel: "siteUnverifiedUser" }])).toBeNull();
  });

  it("asks to connect again when the secret was replaced or Google took the permission back", async () => {
    saved({ sealedToken: seal("lasting"), site: "sc-domain:praavyo.com" });
    google({ "oauth2.googleapis.com/token": { status: 400, error: "invalid_grant" } });
    expect(await (await numbersRoute(new Request(BASE))).json()).toEqual({ state: "expired" });
    process.env.GOOGLE_SEARCH_CLIENT_SECRET = "secret-2";
    expect(await (await numbersRoute(new Request(BASE))).json()).toEqual({ state: "expired" });
    delete process.env.GOOGLE_SEARCH_CLIENT_SECRET;
    expect(await (await numbersRoute(new Request(BASE))).json()).toEqual({ state: "off" });
  });
});

describe("the numbers", () => {
  const row = (key, clicks, impressions) => ({ keys: [key], clicks, impressions, ctr: clicks / impressions, position: 4.25 });
  const answers = {
    "oauth2.googleapis.com/token": { access_token: "a", expires_in: 3600 },
    "/sitemaps": { sitemap: [{ path: "https://www.praavyo.com/sitemap.xml", lastDownloaded: "2026-12-25T10:00:00Z", errors: "0", contents: [{ submitted: "44" }] }] },
    searchAnalytics: (url, { body }) => {
      const { dimensions: [kind], endDate } = JSON.parse(body);
      return { rows: { date: [row(endDate, 3, 40)], query: [row("green villege", 3, 40)], page: [row("https://www.praavyo.com/schools", 3, 40)], country: [row("npl", 3, 40)], device: [row("MOBILE", 3, 40)] }[kind] || [{ clicks: 3, impressions: 40, ctr: 0.075, position: 4.25 }] };
    },
  };

  it("are read and written in words", async () => {
    saved({ sealedToken: seal("numbers"), site: "sc-domain:praavyo.com" });
    google(answers);
    for (const tab of ["week", "month", "quarter"]) {
      const data = await (await numbersRoute(new Request(`${BASE}?range=${tab}`))).json();
      expect(data).toMatchObject({ state: "ready", total: { clicks: 3, impressions: 40 }, sitemap: { pages: 44, errors: 0, warnings: 0 } });
      expect(data.spans.at(-1)).toMatchObject({ end: data.end, clicks: 3 });
      const text = words(draw(<SearchNumbers range={tab} data={data} calendar="AD" />));
      for (const part of ["Clicked 3 Before: 3", "7.5%", "4.3", "green villege", "/schools", "Nepal", "Phone", "Close to the top", "(before 4.3)"]) expect(text).toContain(part);
    }
  });

  it("show a quiet site without a false place", async () => {
    saved({ sealedToken: seal("quiet"), site: "sc-domain:praavyo.com" });
    google({ ...answers, "/sitemaps": {}, searchAnalytics: {} });
    const data = await (await numbersRoute(new Request(BASE))).json();
    const text = words(draw(<SearchNumbers range="month" data={data} calendar="AD" />));
    expect(text).toContain("Average place –");
    expect(words(draw(<SearchOverview pages={[]} site="sc-domain:praavyo.com" numbers={data} calendar="AD" />))).toContain("Google does not have it yet");
    expect(text).not.toMatch(/NaN|undefined|null/);
  });

  it("add up days into weeks, and count a missing day as 0", () => {
    const spans = searchSpans({ days: 14, bar: "week" }, "2026-12-23", [row("2026-12-17", 1, 5), row("2026-12-23", 2, 6), row("2026-12-10", 9, 9)]);
    expect(spans).toEqual([{ start: "2026-12-10", end: "2026-12-16", clicks: 9, impressions: 9 }, { start: "2026-12-17", end: "2026-12-23", clicks: 3, impressions: 11 }]);
  });
});

describe("the pages", () => {
  const URL_OF = "https://www.praavyo.com/schools";
  const send = (route, body) => route(new Request(BASE, { method: "POST", body: JSON.stringify(body) }));
  const stored = (pages) => { const query = { select: () => query, lean: async () => pages }; SearchPage.find.mockReturnValue(query); };
  const before = (page) => { const query = { select: () => query, lean: async () => page }; SearchPage.findOne.mockReturnValue(query); };
  const audit = (more) => ({ title: "Schools", about: "a", ms: 1, links: [], problems: [], ...more });

  it("are checked here and at Google, and what Google lost is remembered", async () => {
    saved({ sealedToken: seal("pages"), site: "sc-domain:praavyo.com" });
    before({ google: { found: true } });
    google({ "oauth2.googleapis.com/token": { access_token: "a", expires_in: 3600 }, "index:inspect": { inspectionResult: { inspectionResultLink: "https://search.google.com/x", indexStatusResult: { verdict: "NEUTRAL", coverageState: "Crawled - currently not indexed", userCanonical: "https://www.praavyo.com/" } } }, [URL_OF]: {} });
    const page = await (await send(checkRoute, { url: URL_OF })).json();
    expect(page).toMatchObject({ url: URL_OF, google: { found: false, gave: "https://www.praavyo.com/", instead: "" }, audit: { problems: expect.any(Array) } });
    expect(page.lostAt).toBeTruthy();
    expect(page.google).not.toHaveProperty("state");
    expect(page.audit).not.toHaveProperty("links");
    SearchPage.findOneAndUpdate.mockClear();
    for (const url of ["https://example.com/", undefined, { $ne: "" }]) expect((await send(checkRoute, { url })).status).toBe(400);
    expect(SearchPage.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it("tell which one no other page links to, once all are read", async () => {
    saved({ sealedToken: seal("pages"), site: "sc-domain:praavyo.com" });
    google({ "oauth2.googleapis.com/token": { access_token: "a", expires_in: 3600 } });
    const alone = async (pages) => { stored(pages); return (await (await pagesRoute(new Request(BASE))).json()).pages.map((page) => page.alone); };
    expect(await alone([{ url: "https://www.praavyo.com", audit: audit() }])).toEqual([false, false]);
    expect(await alone([{ url: "https://www.praavyo.com", audit: audit() }, { url: URL_OF, audit: audit({ links: ["/schools"] }) }])).toEqual([false, true]);
    expect(await alone([{ url: "https://www.praavyo.com", audit: audit({ links: ["/schools"] }) }, { url: URL_OF, audit: audit() }])).toEqual([false, false]);
  });

  it("say in words why Google does not have them, what needs work first", () => {
    const page = (path, words, more) => ({ url: `https://www.praavyo.com${path}`, audit: audit({ title: path }), google: { found: /^Submitted/.test(words), words, link: "https://search.google.com/x", ...more } });
    const pages = [page("/a", "Submitted and indexed"), page("/b", "Discovered - currently not indexed"), page("/events", "Soft 404", { visitedAt: "2026-12-01T00:00:00Z" })];
    const text = words(draw(<SearchPages pages={pages} calendar="AD" />));
    expect(text).toMatch(/In Google 1 of 3 .*Needs work The page looks empty 1 page .*Google needs time Google knows it, but has not visited yet 1 page/);
    expect(words(draw(<SearchOverview pages={pages} site="sc-domain:praavyo.com" numbers={null} calendar="AD" />))).toMatch(/What to do The page looks empty \/events 1 page/);
    for (const [said, name] of [["URL is unknown to Google", "unknown"], ["Crawled - currently not indexed", "refused"], ["Blocked by robots.txt", "closed"], ["Excluded by ‘noindex’ tag", "hidden"], ["Duplicate, Google chose different canonical than user", "copy"], ["Not found (404)", "missing"], ["Server error (5xx)", "broken"], ["Page with redirect", "moved"], ["Blocked due to access forbidden (403)", "locked"], ["Something new", "other"]]) expect([said, reasonOf(said).name]).toEqual([said, name]);
  });

  it("are checked again after a day only", () => {
    const now = new Date().toISOString();
    const pages = [{ url: "new" }, { url: "fresh", auditAt: now, googleAt: now }, { url: "old", auditAt: "2026-01-01T00:00:00Z", googleAt: now }, { url: "unasked", auditAt: now }];
    expect(staleUrls({ state: "ready", pages })).toEqual(["new", "old", "unasked"]);
    expect(staleUrls({ state: "connect", pages })).toEqual(["new", "old"]);
  });

  it("the whole site is checked, with links that lead nowhere", async () => {
    stored([{ url: URL_OF, audit: audit({ links: ["/schools", "/gone", "/search"] }) }]);
    const moved = (to) => new Response(null, { status: 308, headers: { location: to } });
    global.fetch = jest.fn(async (url) => ({
      "https://www.praavyo.com/robots.txt": new Response("Disallow: /school/\nSitemap: x"), "https://www.praavyo.com/sitemap.xml": new Response("<loc>x</loc>"),
      "https://praavyo.com/": moved("https://www.praavyo.com/"), "http://www.praavyo.com/": moved("https://www.praavyo.com/"), "https://www.praavyo.com/search": new Response("ok"),
    })[url] || new Response("", { status: 404 }));
    const { checks, links } = await (await siteRoute(new Request(BASE))).json();
    expect(checks.filter(({ ok }) => !ok).map(({ name }) => name)).toEqual(["No link leads nowhere"]);
    expect(links).toEqual([{ link: "/gone", from: [URL_OF] }]);
  });
});

describe("the speed", () => {
  const answer = { lighthouseResult: { categories: { performance: { score: 0.94 }, accessibility: { score: 1 }, "best-practices": { score: 0.6 }, seo: { score: 0.3 } }, audits: { "largest-contentful-paint": { id: "largest-contentful-paint", score: 0.8, displayValue: "2.5 s" }, img: { id: "img", title: "Smaller pictures", score: 0.5, scoreDisplayMode: "metricSavings", displayValue: "60 KiB" } } }, loadingExperience: { metrics: { INTERACTION_TO_NEXT_PAINT: { percentile: 120, category: "FAST" } } } };

  it("is read in words", () => {
    const text = words(draw(<SpeedResult result={{ ...readSpeed(answer), at: "2026-12-26T00:00:00Z" }} calendar="AD" />));
    for (const part of ["Speed 94", "Main content shows 2.5 s Can be better", "Answers a tap 120 ms Good", "Smaller pictures 60 KiB"]) expect(text).toContain(part);
    expect(words(draw(<SpeedResult result={{ ...readSpeed({ ...answer, loadingExperience: undefined }), at: "2026-12-26T00:00:00Z" }} calendar="AD" />))).toContain("There are not enough yet");
  });

  it("needs its own key, which never leaves the server", async () => {
    delete process.env.PAGESPEED_API_KEY;
    const ask = () => speedRoute(new Request(BASE, { method: "POST", body: JSON.stringify({ url: "https://www.praavyo.com/schools", device: "phone" }) }));
    expect((await ask()).status).toBe(409);
    expect(words(draw(<SearchSpeed pages={[]} canMeasure={false} />))).toContain("PAGESPEED_API_KEY");
    process.env.PAGESPEED_API_KEY = "key-1";
    global.fetch = jest.fn(async () => new Response(JSON.stringify(answer)));
    const text = await (await ask()).text();
    expect(global.fetch.mock.calls[0][0]).not.toContain("key-1");
    expect(text).not.toContain("key-1");
    expect(SearchPage.findOneAndUpdate.mock.calls.at(-1)[1].$set["speed.phone"].scores[0].value).toBe(94);
    delete process.env.PAGESPEED_API_KEY;
  });
});

it("is in the menu, and explains how to start", () => {
  const { tabs } = ADMIN_NAV_LINKS.find(({ name }) => name === "Google Search");
  expect(tabs.map(([, href]) => searchTab(new URL(href, BASE).searchParams.get("tab")))).toEqual(["overview", "performance", "pages", "audit", "speed"]);
  expect(linkTo(draw(<ConnectGoogle state="connect" />), "Connect Google")).toBeTruthy();
  expect(words(draw(<ConnectGoogle state="off" />))).toContain("Vercel");
});
