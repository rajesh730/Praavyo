jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/models/Student", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("@/models/Teacher", () => ({ __esModule: true, default: { findById: jest.fn() } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/models/Achievement", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@pravyo/db/models/PortfolioEntry", () => ({
  __esModule: true,
  PORTFOLIO_KINDS: ["COURSE", "AWARD", "COMPETITION", "OTHER"],
  default: { find: jest.fn(), findOne: jest.fn(), distinct: jest.fn(), exists: jest.fn(), updateMany: jest.fn(), countDocuments: jest.fn(), create: jest.fn() },
}));

import { getServerSession } from "next-auth";
import Student from "@/models/Student";
import Teacher from "@/models/Teacher";
import User from "@/models/User";
import Achievement from "@/models/Achievement";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import { GET, POST } from "@/app/api/portfolio/certificates/route";
import { GET as LIST, POST as WRITE, PATCH as SHARE } from "@/app/api/portfolio/route";
import { PATCH } from "@/app/api/portfolio/[id]/route";
import { POST as VERIFY } from "@/app/api/portfolio/[id]/verification/route";
import { attachCertificates } from "@/lib/portfolio/portfolioCertificates";
import { portfolioKindLabel } from "@/lib/portfolio/portfolioKinds";

const S1 = "507f1f77bcf86cd799439011";
const E1 = "507f1f77bcf86cd799439022";
const chain = (value) => { const q = { select: () => q, sort: () => q, populate: () => q, lean: async () => value }; return q; };
const req = (body, method = "POST") => new Request("http://localhost/api", { method, body: JSON.stringify(body) });
const ctx = { params: Promise.resolve({ id: E1 }) };
const issued = { student: S1, certificateIssuedAt: "2026-12-02", certificateState: "CERTIFICATE_ACTIVE", awardedAt: "2026-12-01", school: { schoolName: "Green School" } };
const quiz = { ...issued, _id: "c1", certificateUrl: "/certificates/c1", placement: "PARTICIPANT", event: { _id: "ev", title: "Quiz", eventOwnershipType: "PLATFORM_EVENT", resultsPublished: true } };
const debate = { ...issued, _id: "c2", certificateUrl: "/certificates/c2", placement: "WINNER", event: { _id: "ev2", title: "Debate", ownerType: "ORGANIZER", ownerId: "org", resultsPublished: true } };
const draft = { ...quiz, _id: "c3", event: { title: "Secret", eventScope: "SCHOOL", resultsPublished: false } };
const course = { ...issued, _id: "c4", student: null, teacher: "t1", certificateUrl: "/certificates/c4", training: { title: "Python", status: "PUBLISHED" } };

beforeEach(() => {
  jest.clearAllMocks();
  getServerSession.mockResolvedValue({ user: { id: S1, role: "STUDENT" } });
  Student.findOne.mockReturnValue(chain({ _id: S1, name: "Sita" }));
  User.find.mockReturnValue(chain([{ _id: "org", organizationName: "Rotary Club" }]));
  Achievement.find.mockReturnValue(chain([quiz, debate, draft]));
  PortfolioEntry.distinct.mockResolvedValue(["c1"]);
  PortfolioEntry.countDocuments.mockResolvedValue(1);
  PortfolioEntry.exists.mockResolvedValue(null);
  PortfolioEntry.create.mockResolvedValue({});
});

it("lists only the owner's own published certificates, filled in, and marks the added ones", async () => {
  const { data } = await (await GET(new Request("http://localhost/api"))).json();
  expect(Achievement.find.mock.calls[0][0]).toMatchObject({ student: S1, certificateRevokedAt: null });
  expect(data.certificates.map((row) => [row.id, row.kind, row.title, row.organisation, row.added])).toEqual([
    ["c1", "COMPETITION", "Quiz – Participant", "Praavyo", true],
    ["c2", "AWARD", "Debate – Winner", "Rotary Club", false],
  ]);
});

it("adds a certificate once, private, whatever else is sent", async () => {
  const response = await POST(req({ certificateIds: ["c1", "c2"], title: "World champion", visibility: "PUBLIC" }));
  expect(response.status).toBe(201);
  expect(PortfolioEntry.create).toHaveBeenCalledTimes(1);
  const saved = PortfolioEntry.create.mock.calls[0][0];
  expect(saved).toMatchObject({ student: S1, ownerType: "STUDENT", certificate: "c2", title: "Debate – Winner" });
  expect(saved.visibility).toBe("PRIVATE");
});

it("refuses a certificate that is not the owner's or not published", async () => {
  expect((await POST(req({ certificateIds: ["someone-else"] }))).status).toBe(404);
  expect((await POST(req({ certificateIds: ["c3"] }))).status).toBe(404);
  expect((await POST(req({ certificateIds: [] }))).status).toBe(400);
  expect(PortfolioEntry.create).not.toHaveBeenCalled();
});

it("works for a teacher's training certificate", async () => {
  getServerSession.mockResolvedValue({ user: { id: "t1", role: "TEACHER" } });
  Teacher.findById.mockReturnValue(chain({ _id: "t1", name: "Gita" }));
  Achievement.find.mockReturnValue(chain([course]));
  await POST(req({ certificateIds: ["c4"] }));
  expect(PortfolioEntry.create.mock.calls[0][0]).toMatchObject({ teacher: "t1", kind: "COURSE", title: "Python", organisation: "Praavyo" });
});

it("shows what the certificate says now, and hides the entry once it is revoked", async () => {
  const entry = { _id: E1, student: S1, certificate: "c2", kind: "AWARD", title: "Old title", description: "I practised daily", visibility: "PRIVATE" };
  PortfolioEntry.find.mockReturnValue(chain([entry]));
  const [row] = (await (await LIST(new Request("http://localhost/api"))).json()).data.entries;
  expect(row).toMatchObject({ title: "Debate – Winner", trust: "VERIFIED", description: "I practised daily", certificate: { id: "c2", url: "/certificates/c2" } });
  expect(row.verification.decidedByName).toBe("Rotary Club");

  Achievement.find.mockReturnValue(chain([]));
  expect((await (await LIST(new Request("http://localhost/api"))).json()).data.entries).toEqual([]);
  Achievement.find.mockReturnValue(chain([{ ...debate, student: "other" }]));
  expect(await attachCertificates([entry])).toEqual([]);
});

it("lets the owner change only their words", async () => {
  const entry = { _id: E1, student: S1, certificate: "c1", title: "Quiz – Participant", save: jest.fn(), set(next) { Object.assign(this, next); }, toObject() { return { ...this }; } };
  PortfolioEntry.findOne.mockResolvedValue(entry);
  const response = await PATCH(req({ title: "Quiz – Winner", kind: "AWARD", description: "Fun", visibility: "PUBLIC" }, "PATCH"), ctx);
  expect(response.status).toBe(200);
  expect(entry).toMatchObject({ title: "Quiz – Participant", description: "Fun" });
  expect(entry.kind).toBeUndefined();
  expect(entry.visibility).toBeUndefined();
  expect((await VERIFY(req({ method: "TEACHER" }), ctx)).status).toBe(400);
});

it("keeps what the owner wrote for Other, and only for Other", async () => {
  PortfolioEntry.create.mockImplementation(async (doc) => ({ toObject: () => ({ _id: E1, ...doc }) }));
  const { data } = await (await WRITE(req({ kind: "OTHER", customKind: " Scout  camp ", title: "Summer 2026" }))).json();
  expect(portfolioKindLabel(data.entry)).toBe("Scout camp");
  await WRITE(req({ kind: "AWARD", customKind: "Nobel prize", title: "Fair" }));
  expect(PortfolioEntry.create.mock.calls[1][0].customKind).toBe("");
  expect(portfolioKindLabel({ kind: "OTHER" })).toBe("Other");
});

it("is private or public as a whole, and new entries follow", async () => {
  expect((await SHARE(req({ visibility: "PUBLIC" }, "PATCH"))).status).toBe(200);
  expect(PortfolioEntry.updateMany).toHaveBeenCalledWith({ student: S1, isDeleted: { $ne: true } }, { $set: { visibility: "PUBLIC" } });
  expect((await SHARE(req({ visibility: "FRIENDS" }, "PATCH"))).status).toBe(400);
  PortfolioEntry.exists.mockResolvedValue({ _id: E1 });
  await POST(req({ certificateIds: ["c2"] }));
  expect(PortfolioEntry.create.mock.calls[0][0].visibility).toBe("PUBLIC");
});
