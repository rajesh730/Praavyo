jest.mock("@/models/DailyAttendance", () => ({ __esModule: true, default: { find: jest.fn(), exists: jest.fn() } }));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/models/Teacher", () => ({}));
jest.mock("@/models/UserNotification", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@pravyo/db/models/TeacherTeachingAssignment", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/lib/academics/schoolGradeConfig", () => ({ loadSchoolGrades: jest.fn(async () => ["Grade 1", "Grade 2", "Grade 3"]) }));
jest.mock("@/lib/notifications/teacherNotifications", () => ({ notifyTeachers: jest.fn() }));
jest.mock("@/lib/shared/nepalTime", () => ({ nepalDay: () => "2027-01-03" }));
import DailyAttendance from "@/models/DailyAttendance";
import Student from "@/models/Student";
import UserNotification from "@/models/UserNotification";
import TeacherTeachingAssignment from "@pravyo/db/models/TeacherTeachingAssignment";
import { normalizeGradeValue } from "@/lib/academics/schoolGrades";
import { remindClassTeacher, schoolDay, schoolMonth } from "@/lib/attendance/schoolAttendance";
import { notifyTeachers } from "@/lib/notifications/teacherNotifications";

const chain = (rows) => { const link = { select: () => link, sort: () => link, populate: () => link, lean: async () => rows }; return link; };
const entry = (student, status, rollNumber = "") => ({ student, name: student, rollNumber, status });
const register = (grade, day, entries) => ({ grade: normalizeGradeValue(grade), day, entries });
const today = "2027-01-03";

beforeEach(() => {
  jest.clearAllMocks();
  Student.find.mockReturnValue(chain([{ grade: "Grade 1" }, { grade: "Grade 1" }, { grade: "Grade 2" }]));
  TeacherTeachingAssignment.find.mockReturnValue(chain([{ grade: "Grade 1", teacher: { _id: "t1", name: "Ram" } }, { grade: "Grade 2", teacher: { _id: "t2", name: "Gita" } }]));
  UserNotification.find.mockReturnValue({ distinct: async () => [] });
  DailyAttendance.find.mockReturnValue(chain([]));
  DailyAttendance.exists.mockResolvedValue(null);
});

test("shows every class with students, saved or not, and days in a row", async () => {
  DailyAttendance.find
    .mockReturnValueOnce(chain([register("Grade 1", today, [entry("Sita", "ABSENT", "2"), entry("Hari", "ABSENT", "1"), entry("Maya", "PRESENT")])]))
    .mockReturnValueOnce(chain([
      register("Grade 1", "2027-01-01", [entry("Sita", "ABSENT"), entry("Hari", "PRESENT")]),
      register("Grade 1", "2026-12-31", [entry("Sita", "ABSENT"), entry("Hari", "ABSENT")]),
    ]));
  const { classes, absent } = await schoolDay("school", today);
  expect(classes).toEqual([
    expect.objectContaining({ grade: "Grade 1", saved: true, present: 1, absent: 2, leave: 0, canRemind: false }),
    expect.objectContaining({ grade: "Grade 2", saved: false, teachers: ["Gita"], canRemind: true, reminded: false }),
  ]);
  expect(absent.map((row) => [row.name, row.days])).toEqual([["Hari", 1], ["Sita", 3]]);
  for (const [query] of DailyAttendance.find.mock.calls) expect(query.school).toBe("school");
});
test("nobody is reminded for a Saturday, an old day or a class without a teacher", async () => {
  TeacherTeachingAssignment.find.mockReturnValue(chain([{ grade: "Grade 1", teacher: { _id: "t1", name: "Ram" } }]));
  expect((await schoolDay("school", "2027-01-02")).classes.some((row) => row.canRemind)).toBe(false);
  expect((await schoolDay("school", "2026-12-20")).classes.some((row) => row.canRemind)).toBe(false);
  expect((await schoolDay("school", today)).classes.map((row) => row.canRemind)).toEqual([true, false]);
  await expect(remindClassTeacher("school", { grade: "Grade 2", day: today })).rejects.toMatchObject({ status: 409 });
  await expect(remindClassTeacher("school", { grade: "Grade 1", day: "2027-01-02" })).rejects.toMatchObject({ status: 400 });
});
test("reminds only that class teacher, once a day, and not after it is saved", async () => {
  await remindClassTeacher("school", { grade: "Grade 1", day: today });
  expect(notifyTeachers).toHaveBeenCalledWith(expect.objectContaining({ teacherIds: ["t1"], school: "school", metadata: { attendanceReminder: { grade: "Grade 1", day: today, sent: today } } }));
  UserNotification.find.mockReturnValue({ distinct: async () => ["Grade 1"] });
  await expect(remindClassTeacher("school", { grade: "Grade 1", day: today })).rejects.toMatchObject({ status: 409 });
  DailyAttendance.exists.mockResolvedValue({ _id: "x" });
  await expect(remindClassTeacher("school", { grade: "Grade 2", day: today })).rejects.toMatchObject({ status: 409 });
  expect(notifyTeachers).toHaveBeenCalledTimes(1);
});
test("adds up a month from the saved days of each student", async () => {
  DailyAttendance.find.mockReturnValue(chain([
    register("Grade 1", "2027-01-01", [entry("Sita", "PRESENT", "10"), entry("Hari", "ABSENT", "9")]),
    register("Grade 1", today, [entry("Sita", "LEAVE", "10"), entry("Hari", "ABSENT", "9"), entry("New", "PRESENT", "11")]),
  ]));
  const month = await schoolMonth("school", { grade: "Grade 1", from: "2026-12-16", to: "2027-01-13" });
  expect(month.schoolDays).toBe(2);
  expect(month.students.map((row) => [row.name, row.present, row.leave, row.absent, row.came])).toEqual([["Hari", 0, 0, 2, 0], ["Sita", 1, 1, 0, 50], ["New", 1, 0, 0, 100]]);
});
test("refuses a future day and a long period", async () => {
  await expect(schoolDay("school", "2027-01-04")).rejects.toMatchObject({ status: 400 });
  await expect(schoolMonth("school", { grade: "Grade 1", from: "2026-01-01", to: "2026-12-31" })).rejects.toMatchObject({ status: 400 });
});
