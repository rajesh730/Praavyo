/** @jest-environment node */
// Research topics in Khoj: who gives them, who sees them, and what students add (owner, 2027-01-01).
import { checkTopic, isOpenTopic, topicLine } from "@/lib/khoj/topicRules";
import { changeTopic, createTopic } from "@/lib/khoj/topicDesk";
import { topicForNewPiece } from "@/lib/khoj/topics";
import KhojTopic from "@/models/KhojTopic";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import User from "@/models/User";
import { upsertNotifications } from "@/lib/notifications/trainingNotifications";
import { notifyAdminsOfTopic } from "@/lib/notifications/adminNotifications";

const answer = (value) => new Proxy({}, { get: (_one, key) => (key === "then" ? undefined : key === "lean" ? async () => value : key === "distinct" ? async () => [] : () => answer(value)) });
jest.mock("@/models/KhojTopic", () => ({ __esModule: true, default: { create: jest.fn(), findOne: jest.fn(), find: jest.fn(), findOneAndUpdate: jest.fn() } }));
jest.mock("@/models/SchoolMagazineArticle", () => ({ __esModule: true, default: { find: jest.fn(), distinct: jest.fn(async () => []) } }));
jest.mock("@/models/SchoolShowcaseProfile", () => ({ __esModule: true, default: {} }));
jest.mock("@/models/MediaAsset", () => ({ __esModule: true, default: { exists: jest.fn(async () => null) } }));
jest.mock("@/models/SchoolConfig", () => ({ __esModule: true, default: { findOne: jest.fn() } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: { findById: jest.fn() } }));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@/lib/infrastructure/afterResponse", () => ({ runAfterResponse: (run) => run() }));
jest.mock("@/lib/notifications/adminNotifications", () => ({ notifyAdminsOfTopic: jest.fn() }));
jest.mock("@/lib/notifications/organizerInbox", () => ({ notifyOrganizer: jest.fn() }));
jest.mock("@/lib/notifications/trainingNotifications", () => ({ upsertNotifications: jest.fn() }));
jest.mock("@/lib/talent/organizerReviews", () => ({ assertActiveOrganizer: jest.fn() }));
jest.mock("@/lib/writing/teacherMagazineDesk", () => ({ getTeacherMagazineSchool: jest.fn(async () => "school") }));
jest.mock("@/lib/writing/freeWritingDesk", () => ({ classTeacherGrades: jest.fn(async () => ["Grade 8"]), writingGradeFilter: jest.fn() }));

const ID = "a".repeat(24);
const as = (role) => ({ user: { id: "me", role, name: "Me" } });
const typed = { title: "Water in our village", question: "Is it clean?" };

beforeEach(() => {
  jest.clearAllMocks();
  User.findById.mockReturnValue(answer({ schoolName: "Green School", organizationName: "Clean Air", schoolConfig: {} }));
  KhojTopic.create.mockImplementation(async (row) => ({ _id: ID, ...row }));
  jest.requireMock("@/models/Student").default.find.mockReturnValue(answer([{ _id: "s1" }]));
  jest.requireMock("@/models/SchoolConfig").default.findOne.mockReturnValue(answer({ gradesCustomized: true, grades: ["Grade 7", "Grade 8"] }));
});

describe("what a giver types", () => {
  it("needs a topic and a question, and keeps only web addresses", () => {
    expect(checkTopic({}).error).toBe("Write the topic.");
    expect(checkTopic({ title: "Water" }).error).toMatch("question");
    expect(checkTopic({ ...typed, links: [{ url: "javascript:alert(1)" }] }).error).toMatch("web address");
    const { value } = checkTopic({ ...typed, links: [{ url: "www.who.int/water" }, { url: "" }], findOut: ["One", " "] });
    expect(value.links).toEqual([{ name: "who.int", url: "https://www.who.int/water" }]);
    expect(value.findOut).toEqual(["One"]);
  });

  it("is open through its last day", () => {
    expect(isOpenTopic({ status: "OPEN", lastDay: "2027-01-15" }, "2027-01-15")).toBe(true);
    expect(isOpenTopic({ status: "OPEN", lastDay: "2027-01-15" }, "2027-01-16")).toBe(false);
    expect(isOpenTopic({ status: "CLOSED" }, "2027-01-01")).toBe(false);
  });
});

describe("the topic named under a piece", () => {
  const first = { title: "Bees", status: "APPROVED", school: "s", showOnSchoolWall: true };
  it("is hidden from who may not see the topic", () => {
    expect(topicLine({ topic: { _id: ID, giver: "SCHOOL", school: "s", status: "OPEN", title: "Water" } }, "s")).toEqual({ id: ID, title: "Water" });
    expect(topicLine({ topic: { _id: ID, giver: "SCHOOL", school: "s", status: "OPEN", title: "Water" } }, "other")).toBeNull();
    expect(topicLine({ topic: { _id: ID, giver: "ORGANIZER", status: "PENDING", title: "Air" } })).toBeNull();
    expect(topicLine({ topic: ID })).toBeNull();
  });
  it("of a student's own topic follows its first piece", () => {
    const line = (piece, school) => topicLine({ topic: { _id: ID, giver: "STUDENT", status: "OPEN", title: "Old", firstWriting: piece } }, school);
    expect(line(first, "s").title).toBe("Bees");
    expect(line(first, "other")).toBeNull();
    expect(line({ ...first, isPublished: true }, "other").title).toBe("Bees");
    expect(line({ ...first, showOnSchoolWall: false }, "s")).toBeNull();
    expect(line({ ...first, isDeleted: true }, "s")).toBeNull();
  });
});

describe("giving a topic", () => {
  it("by a school is open at once, and its students hear of it", async () => {
    await createTopic(as("SCHOOL_ADMIN"), { ...typed, grades: ["Grade 8"] });
    expect(KhojTopic.create).toHaveBeenCalledWith(expect.objectContaining({ giver: "SCHOOL", school: "me", status: "OPEN", grades: ["Grade 8"] }));
    await new Promise(setImmediate);
    expect(upsertNotifications.mock.calls[0][0]).toHaveLength(1);
  });
  it("by a class teacher is only for their own grades", async () => {
    await expect(createTopic(as("TEACHER"), { ...typed, grades: ["Grade 7"] })).rejects.toThrow("grades");
    await expect(createTopic(as("TEACHER"), typed)).rejects.toThrow("Choose your grade");
    await createTopic(as("TEACHER"), { ...typed, grades: ["Grade 8"] });
    expect(KhojTopic.create).toHaveBeenCalledTimes(1);
  });
  it("by an organisation waits for Praavyo, and no student is told", async () => {
    await createTopic(as("ORGANIZER"), typed);
    expect(KhojTopic.create).toHaveBeenCalledWith(expect.objectContaining({ giver: "ORGANIZER", giverName: "Clean Air", status: "PENDING" }));
    expect(notifyAdminsOfTopic).toHaveBeenCalled();
    expect(upsertNotifications).not.toHaveBeenCalled();
  });
  it("refuses a picture that is not one's own", async () => {
    await expect(createTopic(as("SUPER_ADMIN"), { ...typed, cover: { asset: ID } })).rejects.toThrow("picture");
  });
  it("is approved only by Praavyo, and only the text it read", async () => {
    KhojTopic.findOne.mockResolvedValue({ _id: ID, giver: "ORGANIZER", givenBy: "org", status: "PENDING", title: "Air" });
    await expect(changeTopic(as("ORGANIZER"), ID, { action: "APPROVE" })).rejects.toThrow("not waiting");
    KhojTopic.findOneAndUpdate.mockResolvedValue(null);
    await expect(changeTopic(as("SUPER_ADMIN"), ID, { action: "APPROVE", updatedAt: "2027-01-01" })).rejects.toThrow("changed this topic");
  });
});

describe("adding research", () => {
  const student = { _id: "s1", school: "school", grade: "Grade 8" };
  beforeEach(() => {
    SchoolMagazineArticle.find.mockReturnValue(answer([]));
    KhojTopic.find.mockReturnValue(answer([]));
  });
  it("needs a topic this student can see, still open", async () => {
    KhojTopic.findOne.mockReturnValue(answer(null));
    await expect(topicForNewPiece(student, ID)).rejects.toThrow("not here any more");
    KhojTopic.findOne.mockReturnValue(answer({ _id: ID, giver: "SCHOOL", status: "CLOSED" }));
    await expect(topicForNewPiece(student, ID)).rejects.toThrow("closed");
    KhojTopic.findOne.mockReturnValue(answer({ _id: ID, giver: "SCHOOL", status: "OPEN" }));
    expect(await topicForNewPiece(student, ID)).toBe(ID);
  });
  it("can start a new topic", async () => {
    expect(String(await topicForNewPiece(student, "new"))).toMatch(/^[0-9a-f]{24}$/);
    expect(await topicForNewPiece(student, "")).toBeNull();
  });
});
