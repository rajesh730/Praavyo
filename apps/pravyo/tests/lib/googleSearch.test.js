/** Super Admin → Google Search: connecting safely, and what the numbers say. */
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: { role: "SUPER_ADMIN", calendarPreference: "AD" } } }) }));
jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: jest.fn() }) }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/app/sitemap", () => ({ __esModule: true, default: jest.fn(async () => [{ url: "https://www.praavyo.com" }, { url: "https://www.praavyo.com/schools" }]) }));
jest.mock("@pravyo/db/models/GoogleSearchLink", () => ({ __esModule: true, default: { findOne: jest.fn(), updateOne: jest.fn(), findOneAndDelete: jest.fn() } }));

import { getServerSession } from "next-auth";
import GoogleSearchLink from "@pravyo/db/models/GoogleSearchLink";
import { DELETE, GET as numbersRoute } from "@/app/api/admin/google-search/route";
import { GET as connectRoute } from "@/app/api/admin/google-search/connect/route";
import { GET as callbackRoute } from "@/app/api/admin/google-search/callback/route";
import { GET as pagesRoute } from "@/app/api/admin/google-search/pages/route";
import { ConnectGoogle, PageLine, SearchNumbers } from "@/components/admin/GoogleSearchPanel";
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
      for (const route of [numbersRoute, DELETE, connectRoute, callbackRoute, pagesRoute]) expect((await route(new Request(BASE))).status).toBe(status);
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
      const data = await (await numbersRoute(new Request(`${BASE}?tab=${tab}`))).json();
      expect(data).toMatchObject({ state: "ready", total: { clicks: 3, impressions: 40 }, sitemap: { pages: 44, errors: 0 } });
      expect(data.spans.at(-1)).toMatchObject({ end: data.end, clicks: 3 });
      const text = words(draw(<SearchNumbers tab={tab} data={data} calendar="AD" />));
      for (const part of ["Clicked 3 Before: 3", "7.5%", "4.3", "green villege", "/schools", "Nepal", "Phone", "44 pages"]) expect(text).toContain(part);
    }
  });

  it("show a quiet site without a false place", async () => {
    saved({ sealedToken: seal("quiet"), site: "sc-domain:praavyo.com" });
    google({ ...answers, "/sitemaps": {}, searchAnalytics: {} });
    const data = await (await numbersRoute(new Request(BASE))).json();
    const text = words(draw(<SearchNumbers tab="month" data={data} calendar="AD" />));
    expect(text).toContain("Average place –");
    expect(text).toContain("Google does not have the sitemap yet");
    expect(text).not.toMatch(/NaN|undefined|null/);
  });

  it("add up days into weeks, and count a missing day as 0", () => {
    const spans = searchSpans({ days: 14, bar: "week" }, "2026-12-23", [row("2026-12-17", 1, 5), row("2026-12-23", 2, 6), row("2026-12-10", 9, 9)]);
    expect(spans).toEqual([{ start: "2026-12-10", end: "2026-12-16", clicks: 9, impressions: 9 }, { start: "2026-12-17", end: "2026-12-23", clicks: 3, impressions: 11 }]);
  });
});

it("tells of each page whether Google has it, and asks only about Praavyo", async () => {
  saved({ sealedToken: seal("pages"), site: "sc-domain:praavyo.com" });
  google({ "oauth2.googleapis.com/token": { access_token: "a", expires_in: 3600 }, "index:inspect": { inspectionResult: { indexStatusResult: { verdict: "PASS", coverageState: "Submitted and indexed", lastCrawlTime: "2026-12-20T08:00:00Z" } } } });
  expect((await (await pagesRoute(new Request(`${BASE}/pages`))).json()).pages).toHaveLength(2);
  const url = "https://www.praavyo.com/schools";
  const answer = await (await pagesRoute(new Request(`${BASE}/pages?page=${encodeURIComponent(url)}`))).json();
  expect(words(draw(<PageLine url={url} answer={answer} calendar="AD" />))).toContain("In Google");
  expect(words(draw(<PageLine url="https://www.praavyo.com" answer={{ found: false, words: "URL is unknown to Google" }} calendar="AD" />))).toMatch(/Home page.*Not yet/);
  expect((await pagesRoute(new Request(`${BASE}/pages?page=https://example.com/`))).status).toBe(400);
});

it("is in the menu, and explains how to start", () => {
  const { tabs } = ADMIN_NAV_LINKS.find(({ name }) => name === "Google Search");
  expect(tabs.map(([, href]) => searchTab(new URL(href, BASE).searchParams.get("tab")))).toEqual(["month", "week", "quarter", "pages", "audit"]);
  expect(linkTo(draw(<ConnectGoogle state="connect" />), "Connect Google")).toBeTruthy();
  expect(words(draw(<ConnectGoogle state="off" />))).toContain("Vercel");
});
