jest.mock("@/models/DailyAttendance", () => ({ __esModule: true, default: { findOne: jest.fn(), create: jest.fn(), updateOne: jest.fn() } }));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/lib/teachers/classParents", () => ({ classGradesOf: jest.fn() }));
jest.mock("@/lib/shared/nepalTime", () => ({ nepalDay: () => "2027-01-01" }));
jest.mock("@/lib/attendance/absenceNotes", () => ({ onLeave: jest.fn(async () => new Set()) }));
jest.mock("@/lib/attendance/absentAlerts", () => ({ tellAbsences: jest.fn(async () => {}) }));
import { tellAbsences } from "@/lib/attendance/absentAlerts";
import { onLeave } from "@/lib/attendance/absenceNotes";
import DailyAttendance from "@/models/DailyAttendance";
import Student from "@/models/Student";
import { classGradesOf } from "@/lib/teachers/classParents";
import { loadAttendance, saveAttendance } from "@/lib/attendance/dailyAttendance";

const id = "65f0c0ffee0000000000aaaa";
const session = { user: { id: "teacher", role: "TEACHER", schoolId: "school" } };
const roster = [{ _id: id, name: "Student", section: "A" }];
const request = { grade: "Grade 1", day: "2027-01-01", revision: null, entries: [{ student: id, status: "PRESENT" }] };
beforeEach(() => {
  classGradesOf.mockResolvedValue(["Grade 1"]);
  DailyAttendance.findOne.mockReturnValue({ lean: async () => null });
  Student.find.mockReturnValue({ select: () => ({ lean: async () => roster, sort: () => ({ lean: async () => roster }) }) });
  DailyAttendance.create.mockResolvedValue({});
});
test("denies another class before reading records", async () => {
  await expect(loadAttendance(session, "Grade 2", request.day)).rejects.toMatchObject({ status: 403 });
  expect(DailyAttendance.findOne).not.toHaveBeenCalled();
});
test("uses the session school and authoritative roster when creating", async () => {
  await expect(saveAttendance(session, request)).resolves.toBe(0);
  expect(DailyAttendance.create).toHaveBeenCalledWith(expect.objectContaining({ school: "school", grade: "Grade 1", entries: [expect.objectContaining({ student: id, name: "Student", status: "PRESENT" })] }));
});
test("rejects a forged roster and stale revision", async () => {
  await expect(saveAttendance(session, { ...request, entries: [{ student: "65f0c0ffee0000000000bbbb", status: "ABSENT" }] })).rejects.toMatchObject({ status: 409 });
  DailyAttendance.findOne.mockReturnValue({ lean: async () => ({ revision: 2, entries: [] }) });
  await expect(saveAttendance(session, request)).rejects.toMatchObject({ status: 409 });
  expect(DailyAttendance.create).not.toHaveBeenCalled();
});
test("refuses future dates and invalid status", async () => {
  await expect(saveAttendance(session, { ...request, day: "2027-01-02" })).rejects.toMatchObject({ status: 400 });
  await expect(saveAttendance(session, { ...request, entries: [{ student: id, status: "LATE" }] })).rejects.toMatchObject({ status: 400 });
});
test("detects an overlapping edit", async () => {
  DailyAttendance.findOne.mockReturnValue({ lean: async () => ({ revision: 1, entries: [{ student: id, name: "Student", status: "PRESENT" }] }) });
  DailyAttendance.updateOne.mockResolvedValue({ modifiedCount: 0 });
  await expect(saveAttendance(session, { ...request, revision: 1 })).rejects.toMatchObject({ status: 409 });
});
test("saves a correction only at the expected revision", async () => {
  DailyAttendance.findOne.mockReturnValue({ lean: async () => ({ revision: 3, entries: [{ student: id, name: "Student", status: "PRESENT" }] }) });
  DailyAttendance.updateOne.mockResolvedValue({ modifiedCount: 1 });
  await expect(saveAttendance(session, { ...request, revision: 3, entries: [{ student: id, status: "ABSENT" }] })).resolves.toBe(4);
  expect(DailyAttendance.updateOne).toHaveBeenCalledWith(expect.objectContaining({ school: "school", revision: 3 }), expect.objectContaining({ $inc: { revision: 1 } }));
});
test("hands the alerts what was saved before and now, and nothing when saving fails", async () => {
  tellAbsences.mockClear();
  const before = [{ student: id, name: "Student", status: "PRESENT" }];
  DailyAttendance.findOne.mockReturnValue({ lean: async () => ({ revision: 3, entries: before }) });
  DailyAttendance.updateOne.mockResolvedValueOnce({ modifiedCount: 1 }).mockResolvedValueOnce({ modifiedCount: 0 });
  const change = { ...request, revision: 3, entries: [{ student: id, status: "ABSENT" }] };
  await saveAttendance(session, change);
  expect(tellAbsences).toHaveBeenCalledWith(expect.objectContaining({ school: "school", day: request.day, before, revision: 4, entries: [expect.objectContaining({ status: "ABSENT" })] }));
  await expect(saveAttendance(session, change)).rejects.toMatchObject({ status: 409 });
  expect(tellAbsences).toHaveBeenCalledTimes(1);
});
test("adds a student who joined today after the register was saved", async () => {
  const joined = "65f0c0ffee0000000000cccc";
  const both = [...roster, { _id: joined, name: "New student" }];
  Student.find.mockReturnValue({ select: () => ({ sort: () => ({ lean: async () => both }) }) });
  DailyAttendance.findOne.mockReturnValue({ lean: async () => ({ revision: 0, entries: [{ student: id, name: "Student", status: "ABSENT" }] }) });
  const { entries, revision } = await loadAttendance(session, "Grade 1", request.day);
  expect(revision).toBe(0);
  expect(entries.map(({ student, status }) => [student, status])).toEqual([[id, "ABSENT"], [joined, "PRESENT"]]);
});
test("starts a student with an accepted note as Leave", async () => {
  onLeave.mockResolvedValueOnce(new Set([id]));
  const { entries } = await loadAttendance(session, "Grade 1", request.day);
  expect(entries[0].status).toBe("LEAVE");
});
test("keeps the saved list of an earlier day", async () => {
  Student.find.mockClear();
  DailyAttendance.findOne.mockReturnValue({ lean: async () => ({ revision: 1, entries: [{ student: id, name: "Student", status: "PRESENT" }] }) });
  const { entries } = await loadAttendance(session, "Grade 1", "2026-12-31");
  expect(entries).toHaveLength(1);
  expect(Student.find).not.toHaveBeenCalled();
});
test("fills in a forgotten day of the last week, with accepted notes as Leave", async () => {
  onLeave.mockResolvedValueOnce(new Set([id]));
  const { revision, entries } = await loadAttendance(session, "Grade 1", "2026-12-25");
  expect([revision, entries.map((row) => row.status)]).toEqual([null, ["LEAVE"]]);
  await expect(saveAttendance(session, { ...request, day: "2026-12-25" })).resolves.toBe(0);
  expect(DailyAttendance.create).toHaveBeenCalledWith(expect.objectContaining({ day: "2026-12-25" }));
});
test("does not start a day older than that", async () => {
  DailyAttendance.create.mockClear();
  await expect(loadAttendance(session, "Grade 1", "2026-12-24")).resolves.toEqual({ revision: null, entries: [] });
  await expect(saveAttendance(session, { ...request, day: "2026-12-24" })).rejects.toMatchObject({ status: 409 });
  expect(DailyAttendance.create).not.toHaveBeenCalled();
});
test("keeps the saved list of an earlier day", async () => {
  DailyAttendance.findOne.mockReturnValue({ lean: async () => ({ revision: 0, entries: [{ student: "left", name: "Left later", status: "ABSENT" }] }) });
  const { entries } = await loadAttendance(session, "Grade 1", "2026-12-30");
  expect(entries.map((row) => row.name)).toEqual(["Left later"]);
});
