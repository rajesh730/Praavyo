// "Remind teacher" on the Publish results page: each teacher hears once a day,
// about their own subjects only, and the alert opens the right mark sheet.
jest.mock("@/lib/notifications/teacherNotifications", () => ({ notifyTeachers: jest.fn(async () => ({ sent: 1 })) }));
jest.mock("@/models/UserNotification", () => ({ __esModule: true, default: { find: jest.fn() } }));

import UserNotification from "@/models/UserNotification";
import { notifyTeachers } from "@/lib/notifications/teacherNotifications";
import { remindTeachers, withReminders } from "@/lib/exams/marksReminder";

const actor = { id: "s1", school: "s1", role: "SCHOOL_ADMIN" };
const maya = { id: "t1", name: "Maya Rai" };
const hari = { id: "t2", name: "Hari KC" };
const subject = (id, titleEn, missing, students, teachers) => ({ id, titleEn, titleNe: "", missing, students, teachers });
const check = (over) => ({
  grade: "Grade 2", exam: "e1", name: "First Terminal Exam", state: "MISSING",
  subjects: [subject("mat", "Mathematics", 1, ["Ram"], [maya]), subject("nep", "Nepali", 12, ["Ram", "Sita", "Gita"], [maya, hari])],
  ...over,
});
const alreadyReminded = (rows) => UserNotification.find.mockReturnValue({ select: () => ({ lean: async () => rows }) });
const reminderOf = (teacher, over) => ({ recipientTeacher: teacher, metadata: { marksReminder: { kind: "CAS", exam: "e1", grade: "Grade 2", ...over } } });

beforeEach(() => alreadyReminded([]));

describe("remindTeachers", () => {
  it("tells each teacher which of their own subjects still need marks, and opens that sheet", async () => {
    expect(await remindTeachers({ actor, kind: "CAS", check: check() })).toEqual({ reminded: ["Maya Rai", "Hari KC"], already: [] });
    const [[first], [second]] = notifyTeachers.mock.calls;
    expect(first).toMatchObject({
      teacherIds: ["t1"], school: "s1", title: "Marks to enter: Grade 2",
      message: "First Terminal Exam. Mathematics: 1 mark missing (Ram). Nepali: 12 marks missing.",
      href: "/teacher/exams/cas?grade=Grade+2&exam=e1&subject=mat",
    });
    expect(second).toMatchObject({ teacherIds: ["t2"], message: "First Terminal Exam. Nepali: 12 marks missing.", href: "/teacher/exams/cas?grade=Grade+2&exam=e1&subject=nep" });
    expect(first.metadata.marksReminder).toMatchObject({ kind: "CAS", exam: "e1", grade: "Grade 2", day: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
  });

  it("opens the internal exam's own sheet, and says when nothing is entered yet", async () => {
    await remindTeachers({ actor, kind: "INTERNAL", check: check({ state: "NOT_STARTED" }) });
    expect(notifyTeachers.mock.calls[1][0]).toMatchObject({ message: "First Terminal Exam. No marks yet in Nepali.", href: "/teacher/exams/internal?grade=Grade+2&exam=e1" });
  });

  it("does not ring a teacher twice in one day", async () => {
    alreadyReminded([reminderOf("t1")]);
    expect(await remindTeachers({ actor, kind: "CAS", check: check() })).toEqual({ reminded: ["Hari KC"], already: ["Maya Rai"] });
    expect(notifyTeachers).toHaveBeenCalledTimes(1);
  });

  it("says why nobody can be reminded", async () => {
    await expect(remindTeachers({ actor, kind: "CAS", check: check({ state: "READY", subjects: [] }) }))
      .rejects.toMatchObject({ status: 409, message: "No marks are missing in Grade 2." });
    await expect(remindTeachers({ actor, kind: "CAS", check: check({ subjects: [subject("mat", "Mathematics", 1, ["Ram"], [])] }) }))
      .rejects.toMatchObject({ status: 409, message: "No teacher is assigned to Mathematics in Grade 2 yet." });
    expect(notifyTeachers).not.toHaveBeenCalled();
  });
});

describe("withReminders", () => {
  it("shows the grades whose teachers were all reminded today", async () => {
    alreadyReminded([reminderOf("t1"), reminderOf("t1", { grade: "Grade 3" })]);
    const other = check({ grade: "Grade 3", subjects: [subject("sci", "Science", 2, ["Ram", "Sita"], [maya])] });
    const ready = check({ grade: "Grade 4", state: "READY", subjects: [] });
    const overview = await withReminders(actor, "CAS", { exam: { id: "e1" }, exams: [], grades: [check(), other, ready] });
    expect(overview.grades.map((line) => line.reminded)).toEqual([false, true, false]);
  });

  it("asks nothing for a page without an exam", async () => {
    expect(await withReminders(actor, "CAS", { exam: null, exams: [], grades: [] })).toEqual({ exam: null, exams: [], grades: [] });
    expect(UserNotification.find).not.toHaveBeenCalled();
  });
});
