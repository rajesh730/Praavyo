function mockRows(rows) { return { find: () => ({ select: () => ({ lean: async () => rows }) }) }; }
jest.mock("@/models/Student", () => mockRows([{ _id: "s1", school: "sc1" }, { _id: "s2" }]));
jest.mock("@/models/User", () => mockRows([{ _id: "sc1" }]));
jest.mock("@pravyo/db/models/TeacherMembership", () => mockRows([{ teacher: "t1", school: "sc1" }, { teacher: "t1", school: "sc2" }]));
jest.mock("@pravyo/db/models/Parent", () => mockRows([{ _id: "p1", preferences: {} }, { _id: "p2", preferences: {} }]));
jest.mock("@pravyo/db/models/ParentStudentLink", () => mockRows([{ parent: "p1", student: "s1" }]));
jest.mock("@/lib/notifications/trainingNotifications", () => ({ upsertNotifications: jest.fn(async (rows) => rows) }));
jest.mock("@/lib/notifications/parentNotifications", () => ({ createParentNotificationsForTargets: jest.fn(async ({ targets }) => ({ sent: targets.length })) }));

import { generateMetadata } from "@/app/free-training/page";
import { announceTrainingInApp } from "@/lib/freeTraining/announceTraining";
import { createParentNotificationsForTargets } from "@/lib/notifications/parentNotifications";
import { upsertNotifications } from "@/lib/notifications/trainingNotifications";

const at = (time) => new Date(`2027-01-${time}+05:45`).getTime();
afterEach(() => { jest.clearAllMocks(); jest.useRealTimers(); });

it("says it is open once registration is open, apart from the first notice, once to each person", async () => {
  expect(await announceTrainingInApp(at("01T16:00:00"))).toEqual({ students: 2, teachers: 1, schools: 1, parents: 1, parentsWithAccess: 2 });
  const [rows] = upsertNotifications.mock.calls[0];
  expect(rows[0].title).toBe("Free UI/UX training: registration is open!");
  expect(rows[0].dedupeKey).toBe("free-training:uiux-2027-01:open:STUDENT:s1");
  expect(createParentNotificationsForTargets.mock.calls[0][0].targets[0].title).toContain("दर्ता खुल्यो");
});

it("keeps the first notice's words and key, and sends nothing when registration is over", async () => {
  await announceTrainingInApp(new Date("2026-12-30T10:00:00+05:45").getTime());
  expect(upsertNotifications.mock.calls[0][0][0]).toMatchObject({ title: "Free UI/UX training: get ready!", dedupeKey: "free-training:uiux-2027-01:soon:STUDENT:s1" });
  await expect(announceTrainingInApp(at("04T08:00:00"))).rejects.toThrow("over");
});

it("tells Google and shared links what is true today", () => {
  const said = (now) => { jest.useFakeTimers({ now }); return generateMetadata().description; };
  expect(said(at("01T09:00:00"))).toContain("opens on Friday");
  expect(said(at("01T16:00:00"))).toContain("open until Sunday");
  expect(said(at("04T08:00:00"))).toMatch(/30 seats\.$/);
});
