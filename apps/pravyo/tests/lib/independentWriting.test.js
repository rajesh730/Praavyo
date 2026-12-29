jest.mock("@/models/SchoolMagazineArticle", () => ({ __esModule: true, default: { findOneAndUpdate: jest.fn(), updateOne: jest.fn(), countDocuments: jest.fn(), findOne: jest.fn() } }));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { exists: jest.fn() } }));
jest.mock("@/models/UserNotification", () => ({ __esModule: true, default: { create: jest.fn(async () => [{}]) } }));
jest.mock("@pravyo/db/platformTracking", () => ({ recordActivity: jest.fn(), actorFrom: jest.fn(() => ({})) }));
jest.mock("@/lib/infrastructure/realtimeBus", () => ({ publishRealtimeEvent: jest.fn() }));
jest.mock("@/lib/notifications/devicePush", () => ({ pushUserNotifications: jest.fn() }));
jest.mock("@/lib/writing/writingMedia", () => ({
  cleanupRemovedWritingMedia: jest.fn(),
  resolveWritingCover: jest.fn(async ({ coverImage }) => coverImage),
}));

import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import Student from "@/models/Student";
import UserNotification from "@/models/UserNotification";
import { changeOwnWriting, deleteIndependentWriting, isOnPublicProfile, markWritingRead } from "@/lib/writing/independentWriting";
import { isToRead } from "@/lib/writing/writingToRead";
import { isOpenWithoutSchool } from "@/lib/navigation/studentAreas";

const ID = "64b000000000000000000001";
const session = { user: { id: "admin-1", role: "SUPER_ADMIN" } };
const found = (row) => SchoolMagazineArticle.findOneAndUpdate.mockReturnValue({ lean: async () => row });

function writing(fields = {}) {
  return {
    _id: ID, title: "Old", content: "Old text", coverImage: { url: "/a.png" },
    status: "APPROVED", isPublished: false, school: null,
    set(values) { Object.assign(this, values); },
    save: jest.fn(),
    ...fields,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  SchoolMagazineArticle.countDocuments.mockResolvedValue(0);
});

describe("the student's own changes", () => {
  const change = (article, body, visibility = "PUBLIC") => changeOwnWriting({ article, student: { _id: "s1", publicProfile: { visibility } }, body });

  it("posts straight away, never as published by a school or on its wall", async () => {
    const article = writing({ status: "DRAFT" });
    const { message } = await change(article, { title: "New", content: "New text", status: "SUBMITTED", isPublished: true });
    expect(article).toMatchObject({ title: "New", status: "APPROVED", isPublished: false, showOnSchoolWall: false });
    expect(article.publishedAt).toBeInstanceOf(Date);
    expect(article.coverImage).toEqual({ url: "/a.png" });
    expect(message).toContain("Everyone can read it");
    expect((await change(article, { action: "RELEASE_SCHOOL_WALL" }, "PRIVATE")).message).toContain("Everyone can read it");
  });

  it("makes it private again", async () => {
    const article = writing();
    await change(article, { action: "MAKE_PRIVATE" });
    expect(article).toMatchObject({ status: "DRAFT", publishedAt: null });
  });

  it("refuses school actions", async () => {
    const article = writing();
    await expect(change(article, { action: "PUBLISH" })).rejects.toMatchObject({ status: 400 });
    expect(article.save).not.toHaveBeenCalled();
  });
});

describe("Praavyo deletes public writing", () => {
  it("only public writing without a school, and tells the student why", async () => {
    found({ _id: ID, title: "T", authorStudent: "s1" });
    await deleteIndependentWriting({ id: ID, reason: "Copied", session });
    const [filter, update] = SchoolMagazineArticle.findOneAndUpdate.mock.calls[0];
    expect(filter).toMatchObject({ school: null, status: "APPROVED" });
    expect(update.$set).toMatchObject({ isDeleted: true, deletedByRole: "SUPER_ADMIN" });
    expect(UserNotification.create.mock.calls[0][0][0]).toMatchObject({ recipientStudent: "s1", message: "“T”: Copied" });
  });

  it("stops when it is already gone or private", async () => {
    found(null);
    await expect(deleteIndependentWriting({ id: ID, session })).rejects.toMatchObject({ status: 404 });
    expect(UserNotification.create).not.toHaveBeenCalled();
  });
});

it("is read in the version that was on the screen, so a later change is read again", async () => {
  const posted = "2026-12-27T05:00:00.000Z";
  await markWritingRead(ID, posted);
  const checkedAt = SchoolMagazineArticle.updateOne.mock.calls[0][1].$set.checkedAt;
  expect(isToRead({ submittedAt: posted, checkedAt })).toBe(false);
  expect(isToRead({ submittedAt: "2026-12-27T06:00:00.000Z", checkedAt })).toBe(true);
  expect(isToRead({ submittedAt: posted, checkedAt: null })).toBe(true);
  await expect(markWritingRead(ID)).rejects.toMatchObject({ status: 404 });
});

it("shows public writing pictures without exposing a private profile", async () => {
  SchoolMagazineArticle.findOne.mockReturnValue({ select: () => ({ lean: async () => ({ authorStudent: "s1" }) }) });
  Student.exists.mockResolvedValue(true);
  expect(await isOnPublicProfile(ID)).toBe(true);
  expect(Student.exists.mock.calls[0][0]["publicProfile.visibility"]).toBeUndefined();
  expect(Student.exists.mock.calls[0][0].status.$nin).toContain("BLOCKED");
});

it("opens writing and the walls without a school, but no school screen", () => {
  for (const path of ["/student/writing", "/student/school-wall/w1", "/student/magazine", "/student/khoj"]) expect(isOpenWithoutSchool(path)).toBe(true);
  for (const path of ["/student/feedback", "/student/learning/cas", "/student/writing-other"]) expect(isOpenWithoutSchool(path)).toBe(false);
});
