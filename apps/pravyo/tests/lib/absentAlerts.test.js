jest.mock("@/models/AbsenceNote", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/models/UserNotification", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/lib/notifications/tellParents", () => ({ tellParents: jest.fn(async () => ({ sent: 1 })) }));
jest.mock("@/lib/shared/nepalTime", () => ({ nepalDay: () => "2027-01-03" }));
jest.mock("@/lib/students/profileVisibility", () => ({ firstName: (row) => row.name.split(" ")[0] }));
import AbsenceNote from "@/models/AbsenceNote";
import UserNotification from "@/models/UserNotification";
import { tellAbsences } from "@/lib/attendance/absentAlerts";
import { tellParents } from "@/lib/notifications/tellParents";
import { createTranslator } from "@/lib/parents/parentI18n";

const row = (student, status) => ({ student, name: `${student} Rai`, status });
const save = (entries, before, more = {}) => tellAbsences({ school: "school", day: "2027-01-03", entries, before, revision: 1, ...more });
const told = () => tellParents.mock.calls.map(([alert]) => [alert.studentId, alert.title]);

beforeEach(() => {
  jest.clearAllMocks();
  AbsenceNote.find.mockReturnValue({ distinct: async () => [] });
  UserNotification.find.mockReturnValue({ distinct: async () => [] });
});

test("tells the parents of the absent only, if the school lets them see attendance", async () => {
  await save([row("Sita", "ABSENT"), row("Ram", "PRESENT"), row("Hari", "LEAVE")]);
  expect(told()).toEqual([["Sita", "absence.todayTitle"]]);
  expect(tellParents).toHaveBeenCalledWith(expect.objectContaining({ permission: "canViewPortfolio", type: "ATTENDANCE", metadata: { absentDay: "2027-01-03" }, actionUrl: "/parent/attendance" }));
});
test("saving again rings nobody twice", async () => {
  await save([row("Sita", "ABSENT")], [row("Sita", "ABSENT")]);
  expect(tellParents).not.toHaveBeenCalled();
});
test("a parent who said so already is not told", async () => {
  AbsenceNote.find.mockReturnValue({ distinct: async () => ["Sita"] });
  await save([row("Sita", "ABSENT"), row("Ram", "ABSENT")]);
  expect(told()).toEqual([["Ram", "absence.todayTitle"]]);
  expect(AbsenceNote.find).toHaveBeenCalledWith(expect.objectContaining({ noParent: { $ne: true }, status: { $in: ["TEACHER", "ACCEPTED"] } }));
});
test("a corrected mistake is told only to families who got the alert", async () => {
  const before = [row("Sita", "ABSENT"), row("Ram", "ABSENT"), row("Hari", "ABSENT")];
  UserNotification.find.mockReturnValue({ distinct: async () => ["Sita", "Hari"] });
  await save([row("Sita", "PRESENT"), row("Ram", "PRESENT"), row("Hari", "LEAVE")], before);
  expect(told()).toEqual([["Sita", "absence.backTitle"]]);
});
test("a forgotten day rings nobody", async () => {
  await save([row("Sita", "ABSENT")], undefined, { day: "2027-01-01" });
  expect(tellParents).not.toHaveBeenCalled();
});
test("has its words in both languages", () => {
  for (const key of ["absence.todayTitle", "absence.todayBody", "absence.backTitle", "absence.backBody"]) {
    const [en, ne] = ["en", "ne"].map((language) => createTranslator(language)(key, { name: "Sita" }));
    expect(en).not.toBe(key);
    expect(ne).toMatch(/[\u0900-\u097f]/);
  }
});
