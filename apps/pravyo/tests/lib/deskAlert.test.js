/** Students are told about Praavyo Desk's posts: once a day, all of them, in daylight. */
let mockDesk;
let mockSeen;
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@pravyo/db/models/Desk", () => ({ __esModule: true, default: {
  // As MongoDB does it: only a desk that matches is changed and given back.
  findOneAndUpdate: jest.fn((query, { $set }) => ({ lean: async () => {
    if (!mockDesk?.on || mockDesk.alertedDay === query.alertedDay.$ne || !mockDesk.posts.some(({ day }) => day === query["posts.day"])) return null;
    return Object.assign(mockDesk, $set);
  } })),
  findById: () => ({ select: () => ({ lean: async () => mockDesk }) }),
} }));
jest.mock("@pravyo/db/models/PushSubscription", () => ({ __esModule: true, default: { find: () => ({ distinct: async () => ["s1", "s2"] }) } }));
jest.mock("@pravyo/platform/webPush", () => ({ sendAccountPush: jest.fn(async () => ({ sent: 2 })) }));
jest.mock("@/lib/infrastructure/realtimeBus", () => ({ publishRealtimeEvent: jest.fn() }));
jest.mock("@/models/UserSurfaceSeenState", () => ({ __esModule: true, default: {
  updateOne: jest.fn(async (_query, { $set }) => { mockSeen = $set; }),
  findOne: () => ({ select: () => ({ lean: async () => mockSeen }) }),
} }));

import fs from "fs";
import { sendAccountPush } from "@pravyo/platform/webPush";
import { GET } from "@/app/api/cron/desk/route";
import { alertStudents, deskNotice, markDeskSeen } from "@/lib/desk/deskAlert";

const at = (time) => jest.setSystemTime(new Date(time));
const MORNING = "2026-12-28T02:10:00Z"; // 7:55 in Nepal

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate"] });
  at(MORNING);
  jest.clearAllMocks();
  mockSeen = null;
  mockDesk = { on: true, alertedDay: "2026-12-27", alertedAt: new Date("2026-12-27T02:10:00Z"), posts: [{ day: "2026-12-27", title: "Curious" }, { day: "2026-12-28", title: "Eight giants" }, { day: "2026-12-28", title: "A flag" }, { day: "2026-12-29", title: "Tomorrow" }] };
});
afterEach(() => jest.useRealTimers());

it("rings once for all posts of the day, whoever asks first", async () => {
  await Promise.all([GET(), alertStudents(), alertStudents()]);
  expect(sendAccountPush).toHaveBeenCalledTimes(1);
  expect(sendAccountPush.mock.calls[0]).toEqual([
    { role: "STUDENT", accountIds: ["s1", "s2"], excludeIds: [] },
    { notificationId: "desk-2026-12-28", title: "2 new posts from Praavyo Desk", body: "Eight giants\u00a0· A flag", href: "/student/school-wall", schoolId: null },
  ]);
  at("2026-12-29T02:10:00Z");
  await alertStudents();
  expect(sendAccountPush.mock.calls[1][1]).toMatchObject({ title: "New post from Praavyo Desk", body: "Tomorrow" });
});

it("does not ring the student who is reading the posts", async () => {
  await alertStudents({ reader: "s1" });
  expect(sendAccountPush.mock.calls[0][0].excludeIds).toEqual(["s1"]);
  expect(await deskNotice("s1")).toMatchObject({ isRead: true });
});

it("is silent at night, while the desk is off, and on a day without a post", async () => {
  for (const night of ["2026-12-28T00:30:00Z", "2026-12-28T14:30:00Z"]) { at(night); await alertStudents(); }
  at("2027-01-05T06:00:00Z");
  await alertStudents();
  at(MORNING);
  mockDesk.on = false;
  await alertStudents();
  expect(sendAccountPush).not.toHaveBeenCalled();
});

it("stands in the bell as one line until it is read, and goes after a week", async () => {
  await alertStudents();
  expect(await deskNotice("s1")).toMatchObject({ id: "desk-2026-12-28", noticeType: "DESK", href: "/student/school-wall", isRead: false });
  await markDeskSeen("s1");
  expect((await deskNotice("s1")).isRead).toBe(true);
  await markDeskSeen("s1", new Date(0));
  expect((await deskNotice("s1")).isRead).toBe(false);
  at("2027-01-04T06:00:00Z");
  expect(await deskNotice("s1")).toBe(null);
  mockDesk = null;
  expect(await deskNotice("s1")).toBe(null);
});

it("has a daily job in the morning", () => {
  expect(JSON.parse(fs.readFileSync("vercel.json", "utf8")).crons).toEqual([{ path: "/api/cron/desk", schedule: "0 2 * * *" }]);
});
