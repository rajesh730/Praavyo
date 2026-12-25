/** A magazine has one name: in every list, on its own page and in the notice about it. */
function mockRows(rows) { const q = {}; for (const m of ["select", "populate", "sort", "limit"]) q[m] = () => q; q.lean = async () => rows; return q; }
jest.mock("next/server", () => ({ after: jest.fn(), NextResponse: { json: (body, init = {}) => ({ status: init.status || 200, json: async () => body }) } }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/lib/auth/authz", () => ({ requireApiSession: jest.fn() }));
jest.mock("@/lib/notifications/workIndicatorRealtime", () => ({ publishWorkIndicatorsUpdate: jest.fn() }));
jest.mock("@/lib/notifications/magazineOpeningNotices", () => ({}));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { findOne: jest.fn(() => mockRows({ _id: "a1", school: "s1", grade: "Grade 4", status: "ACTIVE" })), findById: jest.fn(() => mockRows({ _id: "a1", school: "s1", grade: "Grade 4", status: "ACTIVE" })) } }));
jest.mock("@/models/MagazineIssue", () => ({ __esModule: true, default: { findOne: jest.fn(), find: jest.fn() } }));
jest.mock("@/models/SchoolMagazineArticle", () => ({ __esModule: true, default: { find: jest.fn(), findOne: jest.fn(), countDocuments: jest.fn(async () => 1) } }));

import { requireApiSession } from "@/lib/auth/authz";
import MagazineIssue from "@/models/MagazineIssue";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import { GET as publicIssue } from "@/app/api/public/magazines/[id]/route";
import { GET as schoolIssues } from "@/app/api/school/magazine-issues/route";
import { GET as studentIssue } from "@/app/api/student/magazine-issues/[id]/route";
import { serializeMagazineIssue } from "@/lib/writing/magazineIssues";

const ID = "65f000000000000000000001";
// The second magazine of December; the school deleted the first one.
const issue = { _id: ID, school: "s1", month: 12, year: 2026, weekNumber: 2, title: "December Magazine 2", status: "PUBLISHED", showOnHome: true, publishedAt: new Date("2026-12-20") };

const signIn = (role) => requireApiSession.mockResolvedValue({ session: { user: { id: "s1", role, schoolId: "s1" } } });

it.each([["the public page", publicIssue], ["the student's page", studentIssue]])("is the same on %s as in the lists", async (_where, GET) => {
  signIn("STUDENT");
  MagazineIssue.findOne.mockImplementation(() => mockRows(issue));
  MagazineIssue.find.mockImplementation(() => mockRows([issue]));
  SchoolMagazineArticle.find.mockImplementation(() => mockRows([{ _id: "w1", title: "Rain", content: "x", authorStudent: { _id: "a1", name: "Sita", grade: "Grade 4", rollNumber: "7" }, publishedAt: new Date("2026-12-20") }]));
  const response = await GET({ url: "http://x/" }, { params: Promise.resolve({ id: ID }) });
  const body = await response.json();
  expect(body.issue?.title).toBe("December Magazine 2");
  expect(body.issue.title).toBe(serializeMagazineIssue(issue).title);
});

it("is the same in the school's own list", async () => {
  signIn("SCHOOL_ADMIN");
  MagazineIssue.find.mockImplementation(() => mockRows([issue]));
  MagazineIssue.findOne.mockImplementation(() => ({ sort: async () => issue }));
  const { issues, currentIssue } = await (await schoolIssues()).json();
  expect([issues[0].title, currentIssue.title, issues[0].articleCount]).toEqual(["December Magazine 2", "December Magazine 2", 1]);
});
