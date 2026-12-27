/** Students and schools are told about everything Praavyo Desk puts out: once, and in daylight. */
let mockDesk;
let mockSeen;
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@pravyo/db/models/Desk", () => ({ __esModule: true, default: {
  // As MongoDB does it: only a desk that matches is changed.
  updateOne: jest.fn(async (query, { $set }) => {
    if (!mockDesk?.on || Number(mockDesk.alertedAt) !== Number(query.alertedAt)) return { modifiedCount: 0 };
    Object.assign(mockDesk, $set);
    return { modifiedCount: 1 };
  }),
  findById: () => ({ select: () => ({ lean: async () => mockDesk && { ...mockDesk } }) }),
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
import { alertDeskReaders, deskNotice, markDeskSeen } from "@/lib/desk/deskAlert";

const at = (time) => jest.setSystemTime(new Date(time));
const MORNING = "2026-12-28T02:10:00Z"; // 7:55 in Nepal

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate"] });
  at(MORNING);
  jest.clearAllMocks();
  mockSeen = null;
  mockDesk = { on: true, told: ["a"], alertedAt: new Date("2026-12-27T02:10:00Z"), posts: [{ id: "a", day: "2026-12-27", title: "Curious" }, { id: "b", day: "2026-12-28", title: "Eight giants" }, { id: "c", day: "2026-12-28", title: "A flag" }, { id: "d", day: "2026-12-29", title: "Tomorrow" }] };
});
afterEach(() => jest.useRealTimers());

const rung = (role) => sendAccountPush.mock.calls.filter(([audience]) => audience.role === role).map(([, delivery]) => delivery);

it("rings students and schools once for what comes out together, whoever asks first", async () => {
  await Promise.all([GET(), alertDeskReaders(), alertDeskReaders()]);
  expect(sendAccountPush.mock.calls).toEqual([
    [{ role: "STUDENT", accountIds: ["s1", "s2"], excludeIds: [] }, expect.objectContaining({ title: "2 new posts from Praavyo Desk", body: "Eight giants\u00a0· A flag", href: "/student/school-wall", schoolId: null })],
    [{ role: "SCHOOL_ADMIN" }, expect.objectContaining({ title: "2 new posts from Praavyo Desk", href: "/school/desk", schoolId: null })],
  ]);
});

it("rings again for each thing posted later the same day, and never twice for one", async () => {
  await alertDeskReaders();
  at("2026-12-28T06:00:00Z");
  mockDesk.posts.push({ id: "lesson-moon", kind: "lesson", day: "2026-12-28", title: "The Moon" });
  await alertDeskReaders();
  at("2026-12-28T07:00:00Z");
  await alertDeskReaders();
  expect(rung("STUDENT")).toHaveLength(2);
  expect(rung("STUDENT")[1]).toMatchObject({ title: "New lesson from Praavyo Desk", body: "The Moon", href: "/student/learn" });
  expect(rung("SCHOOL_ADMIN")[1]).toMatchObject({ body: "The Moon", href: "/school/desk" });
});

it("tells in the morning what was posted at night", async () => {
  await alertDeskReaders();
  at("2026-12-28T15:00:00Z");
  mockDesk.posts.push({ id: "quote-1", kind: "poster", day: "2026-12-28", title: "Climb" });
  await alertDeskReaders();
  expect(rung("STUDENT")).toHaveLength(1);
  at("2026-12-29T02:10:00Z");
  await GET();
  expect(rung("STUDENT")[1].body).toBe("Tomorrow\u00a0· Climb");
});

it("knows what was told before each post was kept", async () => {
  delete mockDesk.told;
  mockDesk.alertedDay = "2026-12-28";
  mockDesk.posts.push({ id: "film-kite", kind: "video", day: "2026-12-28", title: "Kite" });
  await alertDeskReaders();
  expect(rung("SCHOOL_ADMIN")).toEqual([expect.objectContaining({ body: "Kite" })]);
});

it("does not ring the student who is reading the posts", async () => {
  await alertDeskReaders({ reader: "s1" });
  expect(sendAccountPush.mock.calls[0][0].excludeIds).toEqual(["s1"]);
  expect(await deskNotice("s1")).toMatchObject({ isRead: true });
});

it("is silent at night, while the desk is off, and on a day without a post", async () => {
  for (const night of ["2026-12-28T00:30:00Z", "2026-12-28T14:30:00Z"]) { at(night); await alertDeskReaders(); }
  at("2027-01-05T06:00:00Z");
  await alertDeskReaders();
  at(MORNING);
  mockDesk.on = false;
  await alertDeskReaders();
  expect(sendAccountPush).not.toHaveBeenCalled();
});

it("stands in both bells as one line until it is read, and goes after a week", async () => {
  await alertDeskReaders();
  expect(await deskNotice("s1")).toMatchObject({ noticeType: "DESK", href: "/student/school-wall", isRead: false });
  expect(await deskNotice("school", "SCHOOL_ADMIN")).toMatchObject({ title: "2 new posts from Praavyo Desk", href: "/school/desk" });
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
