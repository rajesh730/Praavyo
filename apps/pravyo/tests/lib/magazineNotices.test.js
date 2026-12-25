// What a school hears about its magazine: short, and each name once.
jest.mock("@/models/Notice", () => ({ __esModule: true, default: { create: jest.fn(async (row) => ({ _id: "n1", ...row })), findOneAndUpdate: jest.fn() } }));
jest.mock("@/lib/notifications/service", () => ({ publishNoticeToParents: jest.fn() }));
jest.mock("@/lib/notifications/devicePush", () => ({ pushNoticePublished: jest.fn() }));
jest.mock("@/lib/notifications/noticeRealtime", () => ({ publishNoticeRealtimeEvent: jest.fn() }));

import Notice from "@/models/Notice";
import { pushNoticePublished } from "@/lib/notifications/devicePush";
import { publishNoticeToParents } from "@/lib/notifications/service";
import { announceMagazineIssueCreated, announceMagazinePublished, announceMagazineWritingOpen } from "@/lib/notifications/magazineOpeningNotices";

const issue = { _id: "m1", title: "Hamro Awaj 2083" };

it.each([
  [announceMagazineIssueCreated, "New magazine: Hamro Awaj 2083"],
  [announceMagazineWritingOpen, "Writing is open: Hamro Awaj 2083"],
  [announceMagazinePublished, "New magazine is out: Hamro Awaj 2083"],
])("%p says it in two short sentences at most, and the name once", async (announce, title) => {
  jest.clearAllMocks();
  await announce({ issue, schoolId: "s1", authorId: "u1" });
  const notice = Notice.create.mock.calls[0][0];
  expect(notice.title).toBe(title);
  expect(notice.content).toBeTruthy();
  expect(notice.content).not.toContain("Hamro Awaj");
  expect(notice.content.length).toBeLessThanOrEqual(90);
  expect(pushNoticePublished).toHaveBeenCalledTimes(1);
  expect(publishNoticeToParents).toHaveBeenCalledTimes(1);
});
