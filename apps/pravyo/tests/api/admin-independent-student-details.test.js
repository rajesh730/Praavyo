// Super Admin: the page of one student without a school.
function mockRows(value) { const q = {}; for (const m of ["select", "populate", "sort", "skip", "limit"]) q[m] = () => q; q.lean = async () => value; return q; }
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null }) }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/lib/infrastructure/emailService", () => ({ sendPasswordResetEmail: jest.fn() }));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("@/models/ParticipationRequest", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/models/SchoolMagazineArticle", () => ({ __esModule: true, default: { countDocuments: jest.fn(async () => 2), find: jest.fn() } }));
jest.mock("@pravyo/db/models/PortfolioEntry", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@pravyo/db/models/SignInEvent", () => ({ __esModule: true, default: { findOne: jest.fn(), find: jest.fn() } }));
jest.mock("@pravyo/db/models/PlatformActivity", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@pravyo/db/models/StudentTalentProfile", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("@/lib/portfolio/portfolioCertificates", () => ({
  listOwnCertificates: jest.fn(async () => [{ id: "c1", title: "Quiz – Winner", organisation: "Praavyo", date: null, url: "/certificates/c1" }]),
  attachCertificates: async (rows) => rows,
}));

import { renderToStaticMarkup } from "react-dom/server";
import { getServerSession } from "next-auth";
import Student from "@/models/Student";
import ParticipationRequest from "@/models/ParticipationRequest";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import SignInEvent from "@pravyo/db/models/SignInEvent";
import PlatformActivity from "@pravyo/db/models/PlatformActivity";
import StudentTalentProfile from "@pravyo/db/models/StudentTalentProfile";
import { GET } from "@/app/api/admin/independent-students/[id]/route";
import { GET as listWriting } from "@/app/api/admin/student-writing/route";
import { StudentView } from "@/components/admin/IndependentStudentDetails";

const ID = "6aebb7be2854d61f3b46d4e7";
const open = (id = ID) => GET(new Request("http://localhost/api"), { params: Promise.resolve({ id }) });
const as = (role) => getServerSession.mockResolvedValue({ user: { id: "a1", role } });

beforeEach(() => {
  jest.clearAllMocks();
  as("SUPER_ADMIN");
  Student.findOne.mockReturnValue(mockRows({ _id: ID, name: "Sita Rai", grade: "Grade 8", status: "INDEPENDENT", platformStudentId: "STU-2026-1", parentContactNumber: "9841000000", password: "secret-hash", createdAt: "2026-12-20" }));
  ParticipationRequest.find.mockReturnValue(mockRows([
    { _id: "r1", status: "APPROVED", event: { _id: "e1", title: "Speech" } },
    { _id: "r2", status: "APPROVED", event: null },
  ]));
  PortfolioEntry.find.mockReturnValue(mockRows([]));
  SignInEvent.findOne.mockReturnValue(mockRows({ createdAt: "2026-12-22" }));
  SignInEvent.find.mockReturnValue(mockRows([{ _id: "s1", success: true, device: "Chrome", createdAt: "2026-12-22" }]));
  PlatformActivity.find.mockReturnValue(mockRows([{ _id: "a1", summary: "Sita Rai joined", actor: { role: "STUDENT" }, createdAt: "2026-12-20" }]));
  StudentTalentProfile.findOne.mockReturnValue(mockRows({ categories: [{ category: "Music", item: "Singing" }] }));
  SchoolMagazineArticle.find.mockReturnValue(mockRows([]));
});

it.each(["SCHOOL_ADMIN", "TEACHER", "STUDENT", "ORGANIZER", "PARENT"])("is closed to %s", async (role) => {
  as(role);
  expect((await open()).status).toBe(403);
  expect(Student.findOne).not.toHaveBeenCalled();
});

it("gives the details, without a password or anything the student keeps private", async () => {
  const response = await open();
  const text = await response.text();
  const { data } = JSON.parse(text);
  expect(response.status).toBe(200);
  expect(data).toMatchObject({ name: "Sita Rai", parentPhone: "9841000000", writingCount: 2, profilePublic: false, portfolio: [], lastSignInAt: "2026-12-22" });
  expect(data.events).toEqual([{ id: "r1", eventId: "e1", title: "Speech", date: null, status: "APPROVED" }]);
  expect(text).not.toContain("secret-hash");
  expect(PortfolioEntry.find).not.toHaveBeenCalled();
  expect(SchoolMagazineArticle.countDocuments.mock.calls[0][0]).toMatchObject({ authorStudent: ID, status: "APPROVED" });
});

it("gives the photos, talents and activity, newest first", async () => {
  Student.findOne.mockReturnValue(mockRows({ _id: ID, name: "Sita Rai", status: "INDEPENDENT", photoUrl: "/api/media/r2/now", photoRequest: { asset: "new", status: "PENDING" }, publicProfile: { visibility: "PUBLIC" } }));
  SchoolMagazineArticle.find.mockReturnValue(mockRows([{ title: "The river", coverImage: { url: "/cover" } }]));
  PortfolioEntry.find.mockReturnValue(mockRows([{ _id: "p1", kind: "AWARD", title: "Best speaker", media: ["pic"] }]));
  const { data } = (await (await open()).json());
  expect(data.photos.map(({ url, state }) => [url, state])).toEqual([["/api/media/r2/now", undefined], ["/api/media/r2/new", "PENDING"], ["/cover", undefined], ["/api/media/r2/pic", undefined]]);
  expect(data.talents).toEqual(["Singing"]);
  expect(data.activity.map(({ what }) => what)).toEqual(["Signed in", "Sita Rai joined"]);
  // Only covers of public writing: private pieces stay the student's own.
  expect(SchoolMagazineArticle.find.mock.calls[0][0]).toMatchObject({ authorStudent: ID, school: null, status: "APPROVED" });
});

it("shows the portfolio of a public profile", async () => {
  Student.findOne.mockReturnValue(mockRows({ _id: ID, name: "Sita Rai", status: "INDEPENDENT", publicProfile: { visibility: "PUBLIC" } }));
  PortfolioEntry.find.mockReturnValue(mockRows([{ _id: "p1", kind: "AWARD", title: "Best speaker" }]));
  expect((await (await open()).json()).data.portfolio).toMatchObject([{ id: "p1", title: "Best speaker" }]);
});

it("finds only students without a school", async () => {
  await open();
  expect(Student.findOne.mock.calls[0][0].status).toEqual({ $in: ["INDEPENDENT", "BLOCKED"] });
  Student.findOne.mockReturnValue(mockRows(null));
  expect((await open()).status).toBe(404);
  expect((await open("not-an-id")).status).toBe(404);
});

it("lists one student's public writing only", async () => {
  SchoolMagazineArticle.find.mockReturnValue(mockRows([]));
  expect((await listWriting(new Request(`http://localhost/api?student=${ID}`))).status).toBe(200);
  expect(SchoolMagazineArticle.find.mock.calls[0][0]).toMatchObject({ authorStudent: ID, school: null, status: "APPROVED" });
  expect((await listWriting(new Request("http://localhost/api?student=x"))).status).toBe(404);
});

it("draws every part", async () => {
  const { data } = await (await open()).json();
  const draw = (extra) => renderToStaticMarkup(<StudentView student={{ ...data, writingCount: 0, ...extra }} onDone={() => {}} />);
  const html = draw();
  expect(html).toContain('href="tel:9841000000"');
  expect(html).not.toContain("Student&#x27;s phone");
  expect(html).toContain("Joined");
  expect(html).toContain('href="/certificates/c1"');
  expect(html).toContain("Private profile");
  expect(html).toContain("Not shown while the profile is private");
  expect(draw({ portfolio: [{ id: "p", kind: "Scout camp", title: "Camp 2026", skills: ["Knots"], verified: true }] })).toContain("Skills: Knots");
  expect(draw({ status: "BLOCKED", blockReason: "spam" })).toContain("Unblock");
});
