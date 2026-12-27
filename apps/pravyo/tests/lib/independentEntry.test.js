// Events for students without a school. Design: docs/product/independent-student-accounts.md
jest.mock("@/models/ParticipationRequest", () => ({
  __esModule: true,
  default: { findOne: jest.fn(), create: jest.fn(), countDocuments: jest.fn(), updateOne: jest.fn(), findOneAndUpdate: jest.fn() },
}));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/lib/events/competitionFlow", () => ({ syncApprovedRequestsToRoundOne: jest.fn(), removeStudentsFromCompetition: jest.fn() }));

import ParticipationRequest from "@/models/ParticipationRequest";
import Achievement from "@/models/Achievement";
import Student from "@/models/Student";
import UserNotification from "@/models/UserNotification";
import { removeStudentsFromCompetition, syncApprovedRequestsToRoundOne } from "@/lib/events/competitionFlow";
import {
  isOpenToIndependents,
  joinAsIndependent,
  resolveOpenToIndependents,
  visibleEntries,
  withParentPhones,
  withdrawIndependent,
} from "@/lib/events/independentEntry";
import { currentSchoolYearStart, participantSchoolName, publicResultIdentity } from "@pravyo/core/independentStudents";

const event = (extra = {}) => ({
  _id: "event-1", title: "Speech", createdBy: "admin-1", eventScope: "PLATFORM", status: "APPROVED", lifecycleStatus: "ACTIVE",
  participationFormat: "INDIVIDUAL", openToIndependents: true, eligibleGrades: [], maxParticipants: null, ...extra,
});
const student = (extra = {}) => ({
  _id: "student-1", status: "INDEPENDENT", grade: "Grade 8", recoveryEmail: "a@example.com", recoveryEmailVerifiedAt: new Date(),
  gradeYearStart: currentSchoolYearStart(), parentContactNumber: "9841000000", ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  ParticipationRequest.findOne.mockResolvedValue(null);
  ParticipationRequest.create.mockResolvedValue({ _id: "entry-1" });
  ParticipationRequest.countDocuments.mockResolvedValue(0);
});

describe("which events are open", () => {
  it.each([
    ["not ticked", { openToIndependents: undefined }],
    ["a school's own event", { eventScope: "SCHOOL" }],
    ["waiting for approval", { status: "PENDING" }],
    ["a team event", { participationFormat: "TEAM" }],
    ["cancelled", { lifecycleStatus: "CANCELLED" }],
  ])("closed when %s", async (_name, extra) => {
    expect(isOpenToIndependents(event(extra))).toBe(false);
    expect((await joinAsIndependent({ event: event(extra), student: student() })).status).toBe(403);
    expect(ParticipationRequest.create).not.toHaveBeenCalled();
  });

  it("stores the option only for individual platform events, and keeps it when a form does not send it", () => {
    const base = { eventScope: "PLATFORM", participationFormat: "INDIVIDUAL" };
    expect(resolveOpenToIndependents({ ...base, requested: true })).toBe(true);
    expect(resolveOpenToIndependents({ ...base, requested: undefined, current: true })).toBe(true);
    expect(resolveOpenToIndependents({ ...base, requested: false, current: true })).toBe(false);
    expect(resolveOpenToIndependents({ ...base, requested: "yes" })).toBe(false);
    expect(resolveOpenToIndependents({ ...base, participationFormat: "TEAM", requested: true })).toBe(false);
    expect(resolveOpenToIndependents({ ...base, eventScope: "SCHOOL", requested: true })).toBe(false);
  });
});

describe("joining", () => {
  it("enters the student with no school", async () => {
    const result = await joinAsIndependent({ event: event(), student: student() });
    expect(result.status).toBe(200);
    expect(ParticipationRequest.create).toHaveBeenCalledWith(expect.objectContaining({ student: "student-1", event: "event-1", school: null, status: "APPROVED" }));
    expect(syncApprovedRequestsToRoundOne).toHaveBeenCalledWith({ eventId: "event-1", createdBy: "admin-1" });
  });

  it.each([
    ["EMAIL_NOT_CONFIRMED", { recoveryEmailVerifiedAt: null }],
    ["GRADE_NOT_CONFIRMED", { gradeYearStart: currentSchoolYearStart() - 1 }],
  ])("asks first: %s", async (code, extra) => {
    expect(await joinAsIndependent({ event: event(), student: student(extra) })).toMatchObject({ status: 403, code });
    expect(ParticipationRequest.create).not.toHaveBeenCalled();
  });

  it("needs no parent's phone", async () => {
    expect((await joinAsIndependent({ event: event(), student: student({ parentContactNumber: "To be added" }) })).status).toBe(200);
  });

  it("keeps to the event's grades", async () => {
    expect((await joinAsIndependent({ event: event({ eligibleGrades: ["Grade 9"] }), student: student() })).status).toBe(403);
    expect((await joinAsIndependent({ event: event({ eligibleGrades: ["Grade 8"] }), student: student() })).status).toBe(200);
  });

  it("refuses when full, and ignores the per-school limit", async () => {
    ParticipationRequest.countDocuments.mockResolvedValue(5);
    expect((await joinAsIndependent({ event: event({ maxParticipants: 5 }), student: student() })).status).toBe(400);
    expect((await joinAsIndependent({ event: event({ maxParticipantsPerSchool: 1 }), student: student() })).status).toBe(200);
  });

  it("gives the last place to one student when two arrive together", async () => {
    ParticipationRequest.countDocuments.mockResolvedValueOnce(4).mockResolvedValueOnce(6);
    expect((await joinAsIndependent({ event: event({ maxParticipants: 5 }), student: student() })).status).toBe(400);
    expect(ParticipationRequest.updateOne).toHaveBeenCalledWith({ _id: "entry-1" }, { $set: { status: "WITHDRAWN" } });
    expect(syncApprovedRequestsToRoundOne).not.toHaveBeenCalled();
  });

  it("lets a student who left come back, but not one the organiser removed", async () => {
    const left = { status: "WITHDRAWN", save: jest.fn(async () => ({ _id: "entry-1" })) };
    ParticipationRequest.findOne.mockResolvedValue(left);
    expect((await joinAsIndependent({ event: event(), student: student() })).status).toBe(200);
    expect(left.status).toBe("APPROVED");
    ParticipationRequest.findOne.mockResolvedValue({ status: "REJECTED", save: jest.fn() });
    expect((await joinAsIndependent({ event: event(), student: student() })).status).toBe(403);
  });

  it("leaves only their own entry", async () => {
    ParticipationRequest.findOneAndUpdate.mockResolvedValue({ _id: "entry-1" });
    expect((await withdrawIndependent({ event: event(), student: student() })).status).toBe(200);
    expect(ParticipationRequest.findOneAndUpdate.mock.calls[0][0]).toMatchObject({ student: "student-1", school: null });
    expect(removeStudentsFromCompetition).toHaveBeenCalledWith({ eventId: "event-1", studentIds: ["student-1"] });
  });
});

describe("who sees which entry", () => {
  const sita = { school: null, student: { _id: "student-1", name: "Sita Rai", grade: "Grade 8", email: "a@example.com", platformStudentId: "STU-2026-1" } };
  const ram = { school: { _id: "school-1", schoolName: "Test School" }, student: { _id: "student-2", name: "Ram Thapa", grade: "Grade 8" } };

  it("an organiser gets name and grade, never email or Praavyo ID", () => {
    expect(visibleEntries([sita, ram], { canManage: true })).toEqual([
      { school: null, student: { _id: "student-1", name: "Sita Rai", grade: "Grade 8" } },
      ram,
    ]);
  });

  it("adds the parent's phone only beside a student without a school", async () => {
    Student.find.mockReturnValue({ select: () => ({ lean: async () => [{ _id: "student-1", parentContactNumber: "9841000000" }] }) });
    const rows = await withParentPhones(visibleEntries([sita, ram], { canManage: true }));
    expect(Student.find.mock.calls[0][0]).toEqual({ _id: { $in: ["student-1"] }, status: "INDEPENDENT" });
    expect(rows[0].student).toEqual({ _id: "student-1", name: "Sita Rai", grade: "Grade 8", parentPhone: "9841000000" });
    expect(rows[1]).toBe(ram);
  });

  it("an independent student sees only themself", () => {
    const rows = visibleEntries([sita, ram], { viewerStudent: { _id: "student-1", school: null } });
    expect(rows).toHaveLength(1);
    expect(rows[0].student.name).toBe("Sita Rai");
  });

  it("another student does not get an independent student's name", () => {
    const rows = visibleEntries([sita, ram], { viewerStudent: { _id: "student-2", school: "school-1" } });
    expect(rows.map((row) => row.student.name)).toEqual(["Independent student", "Ram Thapa"]);
  });

  it("public results name nobody without a school and give no certificate link", () => {
    const win = { certificateRecipientName: "Sita Rai", certificateUrl: "/certificates/1" };
    expect(publicResultIdentity({ ...win, school: null })).toEqual({ name: "Independent student", schoolName: "Independent student", certificateUrl: "" });
    expect(publicResultIdentity({ ...win, school: { schoolName: "Test School" } })).toEqual({ name: "Sita Rai", schoolName: "Test School", certificateUrl: "/certificates/1" });
    expect(participantSchoolName(null)).toBe("Independent student");
  });
});

it("a certificate alert reaches a student with no school; other alerts still need one", () => {
  const alert = { recipientStudent: "507f1f77bcf86cd799439011", category: "ACHIEVEMENT", title: "Ready", message: "Your certificate is ready" };
  expect(new UserNotification({ ...alert, targetRole: "STUDENT" }).validateSync()).toBeUndefined();
  expect(new UserNotification({ ...alert, targetRole: "SCHOOL_ADMIN" }).validateSync().errors.school).toBeDefined();
});

it("only an event certificate can have no school", () => {
  const id = "507f1f77bcf86cd799439011";
  expect(new Achievement({ title: "Winner", student: id, event: id }).validateSync()).toBeUndefined();
  expect(new Achievement({ title: "Training", student: id }).validateSync().errors.school).toBeDefined();
});
