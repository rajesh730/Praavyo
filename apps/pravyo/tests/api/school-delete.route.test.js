/** Super Admin changes or deletes a school: setup goes with it, real history blocks it. */
// A function declaration: jest lifts the mocks above any const.
function mockModel() {
  return {
    __esModule: true,
    default: { countDocuments: jest.fn(), deleteMany: jest.fn(), deleteOne: jest.fn(), findOne: jest.fn(), findOneAndUpdate: jest.fn() },
  };
}
jest.mock("@/lib/auth/authz", () => ({ requireApiSession: jest.fn() }));
jest.mock("@/lib/infrastructure/db", () => jest.fn(() => Promise.resolve()));
jest.mock("@/models/User", () => mockModel());
jest.mock("@/models/Student", () => mockModel());
jest.mock("@pravyo/db/models/TeacherMembership", () => mockModel());
jest.mock("@/models/Event", () => mockModel());
jest.mock("@/models/Notice", () => mockModel());
jest.mock("@pravyo/db/models/SchoolConfig", () => mockModel());
jest.mock("@/models/SchoolShowcaseProfile", () => mockModel());
jest.mock("@/models/SchoolInquiry", () => mockModel());
jest.mock("@/models/SchoolWebsiteApiKey", () => mockModel());
jest.mock("@/models/ParticipationRequest", () => mockModel());
jest.mock("@/models/TrainingRegistration", () => mockModel());
jest.mock("@pravyo/db/models/cas/CasSubject", () => mockModel());
jest.mock("@pravyo/db/models/cas/CasLearningOutcome", () => mockModel());
jest.mock("@pravyo/db/models/cas/CasExam", () => mockModel());
jest.mock("@pravyo/db/models/cas/CasAssessment", () => mockModel());
jest.mock("@pravyo/db/models/cas/CasReport", () => mockModel());
jest.mock("@pravyo/db/models/cas/InternalExam", () => mockModel());
jest.mock("@pravyo/db/models/cas/InternalExamMark", () => mockModel());
jest.mock("@/lib/notifications/workIndicatorRealtime", () => ({ publishWorkIndicatorsUpdate: jest.fn() }));
jest.mock("@/lib/infrastructure/emailService", () => ({ sendSchoolApprovalEmail: jest.fn() }));
jest.mock("@pravyo/cas/lib/curriculum/casLibraryService", () => ({ provisionDefaultCurriculum: jest.fn() }));
jest.mock("@pravyo/db/platformTracking", () => ({ recordActivity: jest.fn(), actorFrom: jest.fn(() => ({})) }));

import { requireApiSession } from "@/lib/auth/authz";
import User from "@/models/User";
import Student from "@/models/Student";
import SchoolConfig from "@pravyo/db/models/SchoolConfig";
import CasSubject from "@pravyo/db/models/cas/CasSubject";
import CasLearningOutcome from "@pravyo/db/models/cas/CasLearningOutcome";
import { DELETE, PUT } from "@/app/api/schools/[id]/status/route";
import { recordActivity } from "@pravyo/db/platformTracking";

const ID = "6aebb7be2854d61f3b46d4e7";
const remove = () => DELETE(new Request("http://localhost/x", { method: "DELETE" }), { params: Promise.resolve({ id: ID }) });

beforeEach(() => {
  jest.clearAllMocks();
  requireApiSession.mockResolvedValue({ session: { user: { id: "1", role: "SUPER_ADMIN" } } });
  User.findOne.mockReturnValue({ select: () => ({ lean: () => Promise.resolve({ _id: ID, schoolName: "Demo", status: "UNSUBSCRIBED" }) }) });
  Student.countDocuments.mockResolvedValue(0);
});

it("deletes a school that only has its setup, with that setup", async () => {
  expect((await remove()).status).toBe(200);
  expect(User.deleteOne).toHaveBeenCalledWith({ _id: ID, role: "SCHOOL_ADMIN" });
  for (const model of [SchoolConfig, CasSubject, CasLearningOutcome]) {
    expect(model.deleteMany).toHaveBeenCalledWith({ school: ID });
  }
});

it("keeps a school with students and says why", async () => {
  Student.countDocuments.mockResolvedValue(3);
  const response = await remove();
  expect(response.status).toBe(409);
  const body = await response.json();
  expect(body.code).toBe("SCHOOL_HAS_LINKED_DATA");
  expect(body.message).toContain("3 students");
  expect(User.deleteOne).not.toHaveBeenCalled();
});

it("refuses anyone but the Super Admin", async () => {
  requireApiSession.mockResolvedValue({ session: { user: { id: "1", role: "SCHOOL_ADMIN" } } });
  expect((await remove()).status).toBe(401);
  expect(User.deleteOne).not.toHaveBeenCalled();
});

it("writes in the activity list what was done, in words and not in codes", async () => {
  User.findOne.mockReturnValue({ select: () => ({ lean: () => Promise.resolve({ _id: ID, schoolName: "Demo", schoolPhone: "015550001", status: "PENDING" }) }) });
  User.findOneAndUpdate.mockResolvedValue({ _id: ID, schoolName: "Demo", status: "APPROVED" });
  const change = new Request("http://localhost/x", { method: "PUT", body: JSON.stringify({ status: "APPROVED" }) });
  expect((await PUT(change, { params: Promise.resolve({ id: ID }) })).status).toBe(200);
  expect(recordActivity).toHaveBeenCalledWith(expect.objectContaining({ summary: "Approved Demo", details: { from: "PENDING", to: "APPROVED" } }));
});
