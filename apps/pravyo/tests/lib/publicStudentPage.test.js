function mockRows(rows) { const q = {}; for (const m of ["select", "populate", "sort", "limit"]) q[m] = () => q; q.lean = async () => rows; return q; }
function mockModel() { return { __esModule: true, default: { find: jest.fn(() => mockRows([])), findOne: jest.fn() } }; }
jest.mock("@/lib/khoj/words", () => ({ khojCard: jest.fn(async () => null), khojFeed: jest.fn(async () => ({ me: { words: 0, level: "" }, list: [] })) }));
jest.mock("@/lib/points/studentPoints", () => ({ studentPoints: jest.fn(async () => ({ total: 0, parts: [] })) }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/models/Student", () => mockModel());
jest.mock("@/models/User", () => mockModel());
jest.mock("@/models/Achievement", () => mockModel());
jest.mock("@/models/SchoolMagazineArticle", () => mockModel());
jest.mock("@pravyo/db/models/PortfolioEntry", () => mockModel());
jest.mock("@/components/public/PublicSiteNav", () => ({ __esModule: true, default: () => null }));
jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null }) }));
jest.mock("next/navigation", () => ({ notFound: () => { throw new Error("not found"); } }));

import { renderToStaticMarkup } from "react-dom/server";
import Student from "@/models/Student";
import Achievement from "@/models/Achievement";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import Page from "@/app/students/[id]/page";

const id = "665000000000000000000001";
const student = (extra = {}) => ({ _id: id, name: "Sita Rai", grade: "Grade 8", photoUrl: "/api/media/r2/p1", school: { _id: "665000000000000000000002", schoolName: "Green School" }, publicProfile: { visibility: "PUBLIC", headline: "I love rivers" }, ...extra });
const event = { eventScope: "PLATFORM", publicResultsEnabled: true, resultsPublished: true, title: "Quiz" };
const draw = async (row) => { Student.findOne.mockReturnValue(mockRows(row)); return renderToStaticMarkup(await Page({ params: Promise.resolve({ id }) })); };

it("shows the photo and headline, and no empty section or zero", async () => {
  Achievement.find.mockReturnValue(mockRows([]));
  const html = await draw(student());
  expect(html).toContain("/api/media/r2/p1");
  expect(html).toContain("I love rivers");
  expect(html).not.toMatch(/Achievements<|Published writing<|Portfolio<|>0</);
});

it("puts wins first", async () => {
  Achievement.find.mockReturnValue(mockRows([
    { _id: "a", title: "Joined", placement: "PARTICIPANT", event },
    { _id: "b", title: "Won it", placement: "WINNER", certificateUrl: "/certificates/b", event },
  ]));
  const html = await draw(student());
  expect(html.indexOf("Won it")).toBeLessThan(html.indexOf("Joined"));
});

it("never calls a student without a school verified", async () => {
  Achievement.find.mockReturnValue(mockRows([]));
  expect(await draw(student({ school: null }))).not.toMatch(/verified/i);
});

it("offers the parent's phone without printing it, and only without a school", async () => {
  Achievement.find.mockReturnValue(mockRows([]));
  const alone = await draw(student({ school: null, status: "INDEPENDENT", parentContactNumber: "9841000000" }));
  expect(alone).toContain("Contact parent");
  expect(alone).not.toContain("9841000000");
  expect(await draw(student({ status: "ACTIVE" }))).not.toContain("Contact parent");
});

it("stays closed while private", async () => {
  await expect(draw(student({ publicProfile: { visibility: "PRIVATE" } }))).rejects.toThrow("not found");
});

it("shows a certificate once, and never links a private one", async () => {
  const mine = { student: id, certificateIssuedAt: "2026-12-02", certificateState: "CERTIFICATE_ACTIVE" };
  Achievement.find.mockReturnValue(mockRows([
    { ...mine, _id: "a", title: "Quiz prize", placement: "WINNER", certificateUrl: "/certificates/a", event },
    { ...mine, _id: "p", title: "Dance", certificateUrl: "/certificates/p", program: { title: "Dance day", certificatesPublishedAt: "2026-12-01" } },
  ].map((row) => ({ ...row, event: row.event || (row.program ? undefined : event) }))));
  PortfolioEntry.find.mockReturnValueOnce(mockRows([
    { _id: "e1", student: id, certificate: "a", title: "x", description: "I read every day" },
    { _id: "e2", student: id, certificate: "p", title: "x" },
  ]));
  const html = await draw(student());
  expect(html.split("/certificates/a").length - 1).toBe(1);
  expect(html).toContain("I read every day");
  expect(html).toContain("Dance day");
  expect(html).not.toContain("/certificates/p");
});
