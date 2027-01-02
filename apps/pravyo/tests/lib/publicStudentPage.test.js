// The page anyone can open, drawn with sample records.
function mockRows(rows) { const q = {}; for (const m of ["select", "populate", "sort", "limit"]) q[m] = () => q; q.lean = async () => rows; return q; }
function mockModel() { return { __esModule: true, default: { find: jest.fn(() => mockRows([])), findOne: jest.fn() } }; }
jest.mock("react", () => ({ ...jest.requireActual("react"), cache: (work) => work }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/lib/talent/organizerBranding", () => ({ loadOrganizerBrands: async () => new Map(), organizerBrandFor: () => null }));
jest.mock("@/models/Student", () => mockModel());
jest.mock("@/models/User", () => mockModel());
jest.mock("@/models/StudentTie", () => mockModel());
jest.mock("@/models/Achievement", () => mockModel());
jest.mock("@/models/SchoolMagazineArticle", () => mockModel());
jest.mock("@pravyo/db/models/PortfolioEntry", () => mockModel());
jest.mock("@pravyo/db/models/Recommendation", () => mockModel());
jest.mock("@/components/public/PublicSiteNav", () => ({ __esModule: true, default: () => null }));
jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null }) }));
jest.mock("next/navigation", () => ({ notFound: () => { throw new Error("not found"); } }));

import { renderToStaticMarkup } from "react-dom/server";
import Student from "@/models/Student";
import Achievement from "@/models/Achievement";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import Recommendation from "@pravyo/db/models/Recommendation";
import Page, { generateMetadata } from "@/app/students/[id]/page";

const id = "665000000000000000000001";
const school = { _id: "665000000000000000000002", schoolName: "Green School" };
const student = (extra = {}) => ({ _id: id, name: "Sita Rai", grade: "Grade 8", status: "ACTIVE", photoUrl: "/api/media/r2/p1", school, publicProfile: { visibility: "PUBLIC", headline: "I love rivers" }, ...extra });
const mine = { student: id, certificateIssuedAt: "2026-12-02", certificateState: "CERTIFICATE_ACTIVE", school };
const schoolEvent = { eventScope: "SCHOOL", eventOwnershipType: "SCHOOL_EVENT", resultsPublished: true, title: "Drawing day" };
const quiz = { eventScope: "PLATFORM", eventOwnershipType: "PLATFORM_EVENT", publicResultsEnabled: true, resultsPublished: true, title: "Quiz" };
const params = { params: Promise.resolve({ id }) };
const draw = async (row = student()) => { Student.findOne.mockReturnValue(mockRows(row)); return renderToStaticMarkup(await Page(params)); };

beforeEach(() => { for (const Model of [Achievement, SchoolMagazineArticle, PortfolioEntry, Recommendation]) Model.find.mockReturnValue(mockRows([])); });

it("shows the photo and headline, and no empty part, points, Khoj or edit button", async () => {
  const html = await draw();
  expect(html).toContain("/api/media/r2/p1");
  expect(html).toContain("I love rivers");
  expect(html).not.toMatch(/Certificates and awards|Writing<|Projects<|Skills<|>0<|Khoj|points|student\/journey/);
});

it("shows a school's certificate by itself, prizes first", async () => {
  Achievement.find.mockReturnValue(mockRows([
    { ...mine, _id: "a", placement: "PARTICIPANT", certificateUrl: "/certificates/a", event: quiz },
    { ...mine, _id: "b", placement: "WINNER", certificateUrl: "/certificates/b", event: schoolEvent },
  ]));
  const html = await draw();
  expect(html).toContain("Issued by school");
  expect(html).toContain("Issued by Praavyo");
  expect(html.indexOf("Drawing day")).toBeLessThan(html.indexOf("Quiz"));
});

it("keeps a certificate that is not for the public away from visitors", async () => {
  Achievement.find.mockReturnValue(mockRows([
    { ...mine, _id: "p", certificateUrl: "/certificates/p", program: { title: "Dance day", certificatesPublishedAt: "2026-12-01" } },
    { ...mine, _id: "q", certificateUrl: "/certificates/q", event: { ...quiz, title: "Closed quiz", publicResultsEnabled: false } },
    { ...mine, _id: "r", certificateUrl: "/certificates/r", event: { ...schoolEvent, title: "Not out yet", resultsPublished: false } },
  ]));
  expect(await draw()).not.toMatch(/Dance day|Closed quiz|Not out yet/);
});

it("shows a certificate once with the student's own words, and never links a private one", async () => {
  Achievement.find.mockReturnValue(mockRows([
    { ...mine, _id: "a", placement: "WINNER", certificateUrl: "/certificates/a", event: quiz },
    { ...mine, _id: "p", certificateUrl: "/certificates/p", program: { title: "Dance day", certificatesPublishedAt: "2026-12-01" } },
  ]));
  PortfolioEntry.find.mockReturnValue(mockRows([
    { _id: "e1", student: id, certificate: "a", title: "x", description: "I read every day" },
    { _id: "e2", student: id, certificate: "p", title: "x" },
  ]));
  const html = await draw();
  expect(html.split("/certificates/a").length - 1).toBe(1);
  expect(html).toContain("I read every day");
  expect(html).toContain("Dance day");
  expect(html).not.toContain("/certificates/p");
});

it("never calls the page or its own additions verified", async () => {
  PortfolioEntry.find.mockReturnValue(mockRows([{ _id: "e1", student: id, kind: "PROJECT", title: "Water filter", verification: { status: "REQUESTED" } }]));
  const html = await draw();
  expect(html).toContain("Added by student");
  expect(html).not.toMatch(/verified|waiting for teacher/i);
  expect(JSON.stringify(await generateMetadata(params))).not.toMatch(/verified/i);
});

it("hides phone numbers in everything the student wrote", async () => {
  PortfolioEntry.find.mockReturnValue(mockRows([{ _id: "e1", student: id, kind: "PROJECT", title: "Call 9841000000", organisation: "9841000000", description: "9841000000", skills: ["9841000000"] }]));
  const html = await draw(student({ publicProfile: { visibility: "PUBLIC", headline: "9841000000", bio: "9841000000", dreams: ["9841000000"], lookingFor: "9841000000", after10: "9841000000" } }));
  expect(html).not.toContain("9841000000");
});

it("asks only for recommendations the student shows", async () => {
  Recommendation.find.mockReturnValue(mockRows([{ _id: "r1", teacherName: "Maya Gurung", teacherRole: "Class teacher", schoolName: "Green School", text: "She helps everyone." }]));
  expect(await draw()).toContain("She helps everyone.");
  expect(Recommendation.find).toHaveBeenCalledWith({ student: id, status: "SHOWN" });
});

it("stands when one part cannot be read", async () => {
  Achievement.find.mockImplementation(() => { throw new Error("down"); });
  const quiet = jest.spyOn(console, "error").mockImplementation(() => {});
  const html = await draw();
  expect(html).toContain("Sita Rai");
  expect(html).not.toContain("could not be loaded");
  quiet.mockRestore();
});

it("offers the parent's phone without printing it, and only without a school", async () => {
  const alone = await draw(student({ school: null, status: "INDEPENDENT", parentContactNumber: "9841000000" }));
  expect(alone).toContain("Contact parent");
  // Follow leads to the same profile inside Praavyo, after signing in.
  expect(alone).toContain(`href="/student/login?next=person-${id}"`);
  expect(alone).toMatch(/0<\/strong> followers/);
  expect(alone).not.toContain("9841000000");
  expect(await draw()).not.toContain("Contact parent");
});

it("stays closed while private, and for a merged record", async () => {
  await expect(draw(student({ publicProfile: { visibility: "PRIVATE" } }))).rejects.toThrow("not found");
  await expect(draw(student({ status: "MERGED" }))).rejects.toThrow("not found");
});
