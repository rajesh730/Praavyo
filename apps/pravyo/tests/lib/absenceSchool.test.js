jest.mock("@/models/AbsenceNote", () => ({ __esModule: true, default: { findOneAndUpdate: jest.fn(), create: jest.fn(), exists: jest.fn() } }));
jest.mock("@/models/DailyAttendance", () => ({ __esModule: true, default: { updateMany: jest.fn() } }));
jest.mock("@/models/Teacher", () => ({}));
jest.mock("@pravyo/db/models/TeacherTeachingAssignment", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/lib/teachers/classParents", () => ({ classGradesOf: jest.fn() }));
jest.mock("@/lib/shared/nepalTime", () => ({ nepalDay: () => "2027-01-01" }));
jest.mock("@/lib/notifications/teacherNotifications", () => ({ notifyTeachers: jest.fn() }));
jest.mock("@/lib/notifications/absenceNotifications", () => ({ notifySchoolAbsence: jest.fn() }));
jest.mock("@/lib/notifications/workIndicatorRealtime", () => ({ publishWorkIndicatorsUpdate: jest.fn() }));
jest.mock("@/lib/notifications/tellParents", () => ({ parentsWho: jest.fn(async () => []), tellParents: jest.fn() }));
jest.mock("@/lib/portfolio/portfolioVerification", () => ({ tellStudent: jest.fn() }));
import AbsenceNote from "@/models/AbsenceNote";
import DailyAttendance from "@/models/DailyAttendance";
import TeacherTeachingAssignment from "@pravyo/db/models/TeacherTeachingAssignment";
import { schoolAnswersAbsence, sendAbsence, teacherAnswersAbsence } from "@/lib/attendance/absenceNotes";
import { notifySchoolAbsence } from "@/lib/notifications/absenceNotifications";
import { notifyTeachers } from "@/lib/notifications/teacherNotifications";
import { classGradesOf } from "@/lib/teachers/classParents";

const id = "65f0c0ffee0000000000aaaa";
const row = { _id: id, student: "student", school: "school", name: "Sita Sharma", from: "2027-01-03", to: "2027-01-04" };
const student = { _id: "student", school: "school", status: "ACTIVE", grade: "Grade 8", name: "Sita Sharma" };
const teachers = (list) => TeacherTeachingAssignment.find.mockReturnValue({ select: () => ({ populate: () => ({ lean: async () => list }) }) });

beforeEach(() => {
  jest.clearAllMocks();
  AbsenceNote.findOneAndUpdate.mockReturnValue({ lean: async () => row });
  AbsenceNote.exists.mockResolvedValue(null);
  AbsenceNote.create.mockImplementation(async (note) => ({ ...note, _id: id }));
});

test("the school accepts a note of any class and the days change to Leave", async () => {
  await schoolAnswersAbsence({ school: "school", id, yes: true });
  expect(AbsenceNote.findOneAndUpdate).toHaveBeenCalledWith({ _id: id, school: "school", status: "TEACHER" }, { $set: expect.objectContaining({ status: "ACCEPTED", answeredBy: "SCHOOL", teacher: null }) }, { new: true });
  expect(DailyAttendance.updateMany).toHaveBeenCalledWith(expect.objectContaining({ school: "school", day: { $gte: "2027-01-03", $lte: "2027-01-04" } }), expect.objectContaining({ $set: { "entries.$.status": "LEAVE" } }));
});

test("whoever is second is told that the note has changed", async () => {
  AbsenceNote.findOneAndUpdate.mockReturnValue({ lean: async () => null });
  await expect(schoolAnswersAbsence({ school: "school", id, yes: true })).rejects.toMatchObject({ status: 409 });
  expect(DailyAttendance.updateMany).not.toHaveBeenCalled();
});

test("a no needs a reason and leaves the register alone", async () => {
  await expect(schoolAnswersAbsence({ school: "school", id, yes: false })).rejects.toMatchObject({ status: 400 });
  await schoolAnswersAbsence({ school: "school", id, yes: false, answer: "Exam day" });
  expect(DailyAttendance.updateMany).not.toHaveBeenCalled();
});

test("a teacher answers only for the classes that are theirs", async () => {
  const session = { user: { id: "teacher", schoolId: "school" } };
  classGradesOf.mockResolvedValue(["Grade 8"]);
  await teacherAnswersAbsence({ session, id, yes: true });
  const [filter, change] = AbsenceNote.findOneAndUpdate.mock.calls[0];
  expect(filter.grade.$in).toContain("Grade 8");
  expect(change.$set).toMatchObject({ teacher: "teacher", answeredBy: "TEACHER" });
  classGradesOf.mockResolvedValue([]);
  await expect(teacherAnswersAbsence({ session, id, yes: true })).rejects.toMatchObject({ status: 409 });
});

test("a grade without a class teacher can send a note, and the school is told", async () => {
  teachers([]);
  await expect(sendAbsence({ student, body: { from: "2027-01-03", reason: "SICK" } })).resolves.toMatchObject({ status: "TEACHER" });
  expect(notifySchoolAbsence).toHaveBeenCalledTimes(1);
  teachers([{ teacher: { _id: "t1", name: "Teacher" } }]);
  await sendAbsence({ student, body: { from: "2027-01-03", reason: "SICK" } });
  expect(notifyTeachers).toHaveBeenCalledWith(expect.objectContaining({ teacherIds: ["t1"] }));
  expect(notifySchoolAbsence).toHaveBeenCalledTimes(1);
});
