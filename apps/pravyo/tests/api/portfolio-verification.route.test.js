jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@pravyo/auth/rateLimit", () => ({ applyRateLimit: jest.fn(async () => ({ ok: true })) }));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { findOne: jest.fn(), findById: jest.fn() } }));
jest.mock("@/models/Teacher", () => ({ __esModule: true, default: { findById: jest.fn() } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: { findById: jest.fn() } }));
jest.mock("@pravyo/db/models/PortfolioEntry", () => ({
  __esModule: true,
  PORTFOLIO_KINDS: ["COURSE", "AWARD", "OTHER"],
  default: { findOne: jest.fn() },
}));
jest.mock("@/lib/portfolio/portfolioVerification", () => {
  const actual = jest.requireActual("@/lib/portfolio/portfolioVerification");
  return {
    ...actual,
    teacherCanVerifyAt: jest.fn(),
    notifyStudentOfDecision: jest.fn(async () => {}),
  };
});
jest.mock("@/lib/notifications/teacherNotifications", () => ({ notifyTeachers: jest.fn(async () => ({ sent: 1 })) }));
jest.mock("@/lib/infrastructure/emailService", () => ({ sendPortfolioVerificationEmail: jest.fn() }));

import { getServerSession } from "next-auth";
import Student from "@/models/Student";
import Teacher from "@/models/Teacher";
import User from "@/models/User";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import { hashIssuerToken, notifyStudentOfDecision, teacherCanVerifyAt } from "@/lib/portfolio/portfolioVerification";
import { notifyTeachers } from "@/lib/notifications/teacherNotifications";
import { sendPortfolioVerificationEmail } from "@/lib/infrastructure/emailService";
import { POST as requestVerification } from "@/app/api/portfolio/[id]/verification/route";
import { POST as teacherAnswer } from "@/app/api/teacher/verifications/[id]/route";
import { GET as issuerGet, POST as issuerAnswer } from "@/app/api/portfolio/verify/[token]/route";

const STUDENT_ID = "507f1f77bcf86cd799439011";
const ENTRY_ID = "507f1f77bcf86cd799439022";
const OLD_SCHOOL = "507f1f77bcf86cd799439001";
const OTHER_SCHOOL = "507f1f77bcf86cd799439009";
const TEACHER_ID = "507f1f77bcf86cd799439033";
const TOKEN = "a".repeat(64);
const chain = (value) => ({ select: () => chain(value), lean: async () => value });
const post = (body) => new Request("http://localhost/x", { method: "POST", body: JSON.stringify(body) });
const ctx = (params) => ({ params: Promise.resolve(params) });

function storedEntry(verification = { status: "NONE" }, extra = {}) {
  return {
    _id: ENTRY_ID,
    ownerType: "STUDENT",
    student: STUDENT_ID,
    title: "District Science Fair",
    organisation: "Kaski DEO",
    description: "",
    verification,
    ...extra,
    save: jest.fn(async () => {}),
    populate: jest.fn(async () => {}),
    toObject() { return { ...this }; },
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  // A student who left OLD_SCHOOL (lifelong mode).
  getServerSession.mockResolvedValue({ user: { id: STUDENT_ID, role: "STUDENT", lifelong: true } });
  Student.findOne.mockReturnValue(chain({ _id: STUDENT_ID, name: "Sita", school: OLD_SCHOOL, enrollments: [{ school: OLD_SCHOOL }] }));
});

describe("asking a teacher", () => {
  it("sends the request and rings the teacher, for a school the student studied at", async () => {
    const entry = storedEntry();
    PortfolioEntry.findOne.mockResolvedValue(entry);
    teacherCanVerifyAt.mockResolvedValue(true);
    const response = await requestVerification(post({ method: "TEACHER", teacherId: TEACHER_ID, schoolId: OLD_SCHOOL }), ctx({ id: ENTRY_ID }));
    expect(response.status).toBe(200);
    expect(entry.verification).toMatchObject({ status: "REQUESTED", method: "TEACHER", teacher: TEACHER_ID, school: OLD_SCHOOL });
    expect(notifyTeachers).toHaveBeenCalledWith(expect.objectContaining({ teacherIds: [TEACHER_ID], school: OLD_SCHOOL, href: "/teacher/verifications" }));
  });

  it("refuses a school the student never studied at", async () => {
    PortfolioEntry.findOne.mockResolvedValue(storedEntry());
    teacherCanVerifyAt.mockResolvedValue(true);
    const response = await requestVerification(post({ method: "TEACHER", teacherId: TEACHER_ID, schoolId: OTHER_SCHOOL }), ctx({ id: ENTRY_ID }));
    expect(response.status).toBe(403);
    expect(notifyTeachers).not.toHaveBeenCalled();
  });

  it("refuses an already verified entry", async () => {
    PortfolioEntry.findOne.mockResolvedValue(storedEntry({ status: "VERIFIED" }));
    expect((await requestVerification(post({ method: "TEACHER", teacherId: TEACHER_ID, schoolId: OLD_SCHOOL }), ctx({ id: ENTRY_ID }))).status).toBe(400);
  });
});

describe("asking the organisation by email", () => {
  it("stores only a hash of the link's secret and emails the link", async () => {
    const entry = storedEntry();
    PortfolioEntry.findOne.mockResolvedValue(entry);
    sendPortfolioVerificationEmail.mockResolvedValue({ success: true });
    const response = await requestVerification(post({ method: "ISSUER_EMAIL", email: "Office@Example.org", name: "Kaski DEO" }), ctx({ id: ENTRY_ID }));
    expect(response.status).toBe(200);
    const { link } = sendPortfolioVerificationEmail.mock.calls[0][0];
    const token = link.split("/portfolio/verify/")[1];
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect(entry.verification.tokenHash).toBe(hashIssuerToken(token));
    expect(entry.verification.issuerEmail).toBe("office@example.org");
    expect(JSON.stringify(await response.json())).not.toContain(token);
  });

  it("puts the entry back when the email cannot be sent", async () => {
    const entry = storedEntry({ status: "DECLINED", decidedByName: "Someone" });
    PortfolioEntry.findOne.mockResolvedValue(entry);
    sendPortfolioVerificationEmail.mockResolvedValue({ success: false, error: "not configured" });
    const response = await requestVerification(post({ method: "ISSUER_EMAIL", email: "office@example.org" }), ctx({ id: ENTRY_ID }));
    expect(response.status).toBe(502);
    expect(entry.verification).toMatchObject({ status: "DECLINED", decidedByName: "Someone" });
  });

  it("rejects a bad email", async () => {
    PortfolioEntry.findOne.mockResolvedValue(storedEntry());
    expect((await requestVerification(post({ method: "ISSUER_EMAIL", email: "not-an-email" }), ctx({ id: ENTRY_ID }))).status).toBe(400);
  });
});

describe("the organisation's link", () => {
  const open = (expiresAt) => storedEntry({
    status: "REQUESTED",
    method: "ISSUER_EMAIL",
    issuerEmail: "office@example.org",
    issuerName: "Kaski DEO",
    tokenHash: hashIssuerToken(TOKEN),
    tokenExpiresAt: expiresAt,
  });

  beforeEach(() => {
    Student.findById.mockReturnValue(chain({ _id: STUDENT_ID, name: "Sita", school: OLD_SCHOOL }));
  });

  it("looks the request up by the hash, never the raw token", async () => {
    PortfolioEntry.findOne.mockResolvedValue(open(new Date(Date.now() + 86400000)));
    const response = await issuerGet(new Request("http://localhost/x"), ctx({ token: TOKEN }));
    expect(response.status).toBe(200);
    expect(PortfolioEntry.findOne.mock.calls[0][0]["verification.tokenHash"]).toBe(hashIssuerToken(TOKEN));
    expect((await response.json()).data).toMatchObject({ status: "REQUESTED", ownerName: "Sita" });
  });

  it("confirms the entry and tells the student", async () => {
    const entry = open(new Date(Date.now() + 86400000));
    PortfolioEntry.findOne.mockResolvedValue(entry);
    const response = await issuerAnswer(post({ decision: "VERIFY", name: "Ram Thapa" }), ctx({ token: TOKEN }));
    expect(response.status).toBe(200);
    expect(entry.verification.status).toBe("VERIFIED");
    expect(entry.verification.decidedByName).toBe("Ram Thapa, Kaski DEO");
    expect(notifyStudentOfDecision).toHaveBeenCalled();
  });

  it("refuses an expired link and a malformed token", async () => {
    PortfolioEntry.findOne.mockResolvedValue(open(new Date(Date.now() - 1000)));
    expect((await issuerAnswer(post({ decision: "VERIFY" }), ctx({ token: TOKEN }))).status).toBe(410);
    expect((await issuerGet(new Request("http://localhost/x"), ctx({ token: "short" }))).status).toBe(404);
  });
});

describe("the teacher's answer", () => {
  beforeEach(() => {
    getServerSession.mockResolvedValue({ user: { id: TEACHER_ID, role: "TEACHER", schoolId: OLD_SCHOOL } });
    Teacher.findById.mockReturnValue(chain({ name: "Gita Rai" }));
    User.findById.mockReturnValue(chain({ schoolName: "Green Villege" }));
    Student.findById.mockReturnValue(chain({ _id: STUDENT_ID, school: OLD_SCHOOL }));
  });

  it("verifies in one tap, only for the teacher who was asked", async () => {
    const entry = storedEntry({ status: "REQUESTED", method: "TEACHER", teacher: TEACHER_ID, school: OLD_SCHOOL });
    PortfolioEntry.findOne.mockResolvedValue(entry);
    teacherCanVerifyAt.mockResolvedValue(true);
    const response = await teacherAnswer(post({ decision: "VERIFY" }), ctx({ id: ENTRY_ID }));
    expect(response.status).toBe(200);
    expect(PortfolioEntry.findOne.mock.calls[0][0]).toMatchObject({ "verification.teacher": TEACHER_ID, "verification.status": "REQUESTED" });
    expect(entry.verification).toMatchObject({ status: "VERIFIED", decidedByName: "Gita Rai, Green Villege" });
  });

  it("is refused once the teacher no longer works at that school", async () => {
    PortfolioEntry.findOne.mockResolvedValue(storedEntry({ status: "REQUESTED", method: "TEACHER", teacher: TEACHER_ID, school: OLD_SCHOOL }));
    teacherCanVerifyAt.mockResolvedValue(false);
    expect((await teacherAnswer(post({ decision: "VERIFY" }), ctx({ id: ENTRY_ID }))).status).toBe(403);
  });
});
