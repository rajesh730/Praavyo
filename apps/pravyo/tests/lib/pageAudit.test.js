/** Super Admin → Google Search → Audit, and the texts the public pages give to Google. */
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/app/sitemap", () => ({ __esModule: true, default: jest.fn(async () => Array.from({ length: 13 }, (_, at) => ({ url: `https://www.praavyo.com/schools/${at}` }))) }));

import fs from "fs";
import { getServerSession } from "next-auth";
import { GET } from "@/app/api/admin/google-search/audit/route";
import { AuditReport } from "@/components/admin/PageAudit";
import { auditPage, auditReport } from "@/lib/googleSearch/pageAudit";
import { pageDescription, pageTitle } from "@/lib/public/pageDescription";
import { writingData } from "@/lib/public/structuredData";
import { draw, words } from "../helpers/drawnScreen";

const url = "https://www.praavyo.com/schools/1";
const about = "A school in Bhaktapur, Nepal: grades 1 to 10, admission, events and writing.";
const page = ({ title = "Hill School | Praavyo", head = "", text = "word ".repeat(100), description = about, canonical = url } = {}) =>
  `<html><head><title>${title}</title><meta name="description" content="${description}"/><link rel="canonical" href="${canonical}"/><meta property="og:image" content="https://www.praavyo.com/a.png"/>${head}</head><body><main><h1>Hill</h1><img alt="" src="a"/>${text}</main></body></html>`;
const audit = (options, more) => auditPage({ url, status: 200, ms: 200, html: page(options), ...more });

describe("one page", () => {
  it("passes when everything is there", () => {
    expect(audit()).toMatchObject({ title: "Hill School", about, problems: [] });
    expect(auditPage({ url: "https://www.praavyo.com", status: 200, ms: 1, html: page({ canonical: "https://www.praavyo.com/", text: "short" }) }).problems).toEqual([]);
  });

  it("names each thing that is wrong", () => {
    expect(audit({ head: '<meta name="robots" content="noindex, follow"/>' }).problems).toEqual(["hidden"]);
    expect(audit({ canonical: "https://www.praavyo.com" }).problems).toEqual(["copy"]);
    expect(audit({ title: "Praavyo" }).problems).toEqual(["untitled"]);
    expect(audit({ title: "a".repeat(80) }).problems).toEqual(["longTitle"]);
    expect(audit({ description: "we fall we, grow" }).problems).toEqual(["thinAbout"]);
    expect(audit({ text: '<img src="b"/> few words' }).problems).toEqual(["unnamed", "thin"]);
    expect(audit({}, { ms: 5000 }).problems).toEqual(["slow"]);
    expect(audit({}, { status: 404 }).problems).toEqual(["closed"]);
  });
});

it("the report puts what keeps pages out of Google first, and finds two pages alike", () => {
  const pages = [audit(), { ...audit(), url: `${url}2` }, { ...audit({ title: "Praavyo", description: about.replace("A", "One") }), url: `${url}3` }];
  const report = auditReport(pages);
  expect(report.good).toBe(0);
  expect(report.problems.map(({ name }) => name)).toEqual(["untitled", "sameTitle", "sameAbout"]);
  const text = words(draw(<AuditReport pages={pages} />));
  expect(text).toMatch(/Fix first No title of its own 1 page .*Can be better The same title as another page 2 pages/);
  expect(words(draw(<AuditReport pages={[audit()]} />))).toContain("Every page is ready for Google.");
});

it("checks ten pages at a time, for Super Admin only", async () => {
  global.fetch = jest.fn(async (address) => { if (address.endsWith("/3")) throw new Error("down"); return new Response(page({ canonical: address })); });
  const ask = (from) => GET(new Request(`https://www.praavyo.com/api/admin/google-search/audit?from=${from}`));
  getServerSession.mockResolvedValue({ user: { id: "1", role: "TEACHER" } });
  expect((await ask(0)).status).toBe(403);
  expect(global.fetch).not.toHaveBeenCalled();
  getServerSession.mockResolvedValue({ user: { id: "1", role: "SUPER_ADMIN" } });
  const first = await (await ask(0)).json();
  expect([first.total, first.pages.length, (await (await ask(10)).json()).pages.length]).toEqual([13, 10, 3]);
  expect(first.pages.filter(({ problems }) => problems.length).map(({ problems }) => problems)).toEqual([["closed"]]);
});

describe("what a page tells Google", () => {
  it("adds facts to a short introduction and cuts a long one between words", () => {
    expect(pageDescription("we fall  we, grow", "Hill School, Nepal.")).toBe("we fall we, grow. Hill School, Nepal.");
    expect(pageDescription("", "Hill School.")).toBe("Hill School.");
    expect(pageDescription("नमस्ते।", "Hill.")).toBe("नमस्ते। Hill.");
    const long = pageDescription("learning together ".repeat(20));
    expect(long.length).toBeLessThanOrEqual(160);
    expect(long).toMatch(/(learning|together)…$/);
  });

  it("leaves the brand off a title that is already long", () => {
    expect(pageTitle(" Hill  School ")).toBe("Hill School");
    expect(pageTitle("a".repeat(60))).toEqual({ absolute: "a".repeat(60) });
  });

  it("tells of a writing only what its page shows", () => {
    const article = { id: "w1", title: "मेरो विद्यालय", publishedAt: "2026-12-01T00:00:00.000Z", coverImage: null, authorStudent: { name: "Aryan", grade: "3" } };
    const [facts] = writingData({ article, writerHref: "", school: null })["@graph"];
    expect(facts).toMatchObject({ "@type": "Article", inLanguage: "ne", author: { name: "Aryan", url: undefined }, publisher: { name: "Praavyo" } });
    expect(JSON.stringify(facts)).not.toMatch(/grade|school"/i);
  });

  it("every fixed page has its own address, title and a full introduction", () => {
    const layouts = ["(auth)/login/layout.js", "student/login/layout.js", "organizer/apply/layout.js", "(auth)/register/page.js", "student/register/page.js", "contact/page.js", "events/page.js", "organisations/page.js", "winners/page.js", "student-voices/page.js"];
    for (const file of layouts) {
      const code = fs.readFileSync(`app/${file}`, "utf8");
      expect([file, /canonical: "\/[^"]/.test(code), /title: "/.test(code), (code.match(/description: "([^"]*)"/)?.[1].length || 0) >= 70]).toEqual([file, true, true, true]);
    }
  });
});

it("no page waits for a font from another server", () => {
  expect(fs.readFileSync("app/globals.css", "utf8") + fs.readFileSync("app/fonts.css", "utf8")).not.toMatch(/googleapis|gstatic/);
  for (const [, file] of fs.readFileSync("app/fonts.css", "utf8").matchAll(/url\("\.\/(fonts\/[^"]+)"\)/g)) expect([file, fs.existsSync(`app/${file}`)]).toEqual([file, true]);
});
