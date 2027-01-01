/** @jest-environment node */
// The school reads one and the same piece: sends it back, publishes it, hides it (owner, 2027-01-01).
import { hasChanges, markChanges } from "@/lib/writing/changes";
import { deskState, readersNow, schoolReadsFirst, sharedWith, wantedFrom } from "@/lib/writing/readers";
import { newComment, reviewWriting } from "@/lib/writing/schoolReview";
import { changeReaders } from "@/lib/writing/studentWritings";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import { notifyWritingSentBack } from "@/lib/notifications/magazineNotifications";

jest.mock("@/models/SchoolMagazineArticle", () => ({ __esModule: true, default: { findOneAndUpdate: jest.fn() } }));
jest.mock("@/models/MagazineIssue", () => ({ __esModule: true, default: {} }));
jest.mock("@/lib/infrastructure/afterResponse", () => ({ runAfterResponse: (run) => run() }));
jest.mock("@/lib/shared/lifecycle", () => ({ recordLifecycleAudit: jest.fn() }));
jest.mock("@/lib/notifications/workIndicatorRealtime", () => ({ publishWorkIndicatorsUpdate: jest.fn() }));
jest.mock("@/lib/notifications/schoolWallNotifications", () => ({ notifySchoolWallShown: jest.fn() }));
jest.mock("@/lib/notifications/writingMilestoneNotifications", () => ({ notifyWritingMilestone: jest.fn() }));
jest.mock("@/lib/notifications/magazineNotifications", () => ({ notifyWritingSentBack: jest.fn() }));
jest.mock("@/lib/notifications/pointNotifications", () => ({ congratulateWriting: jest.fn() }));

const teacher = { user: { id: "t1", role: "TEACHER", name: "Maya Gurung" } };
const sent = { _id: "w1", title: "Haze", content: "Five days.", status: "SUBMITTED", submissionSource: "FREE_WRITE", submittedAt: new Date("2027-01-01"), wantedReaders: "EVERYONE", authorStudent: "s1" };
const decide = (body, article = sent) => reviewWriting({ article, school: "school", action: body.action, body, session: teacher });

beforeEach(() => {
  jest.clearAllMocks();
  SchoolMagazineArticle.findOneAndUpdate.mockImplementation((_where, { $set }) => ({ lean: async () => ({ ...sent, ...$set }) }));
});

describe("who reads first", () => {
  it("is the school up to Grade 10", () => {
    expect(["Nursery", "Grade 1", "Grade 10", "कक्षा ८", "", undefined].every(schoolReadsFirst)).toBe(true);
    expect(["Grade 11", "12", "Bachelor 1st year"].some(schoolReadsFirst)).toBe(false);
  });

  it("knows who can read a piece now, and what the school has to do", () => {
    expect(readersNow({ status: "DRAFT", showOnSchoolWall: true })).toBe("ONLY_ME");
    expect(readersNow(sharedWith("SCHOOL"))).toBe("SCHOOL");
    expect(readersNow(sharedWith("EVERYONE"))).toBe("EVERYONE");
    expect(deskState(sent)).toBe("TO_READ");
    expect(deskState({ ...sent, status: "REJECTED" })).toBe("BACK");
    expect(deskState(sharedWith("SCHOOL"))).toBe("SHARED");
    expect(deskState({ ...sharedWith("SCHOOL"), status: "SUBMITTED", wantedReaders: "EVERYONE" })).toBe("TO_READ");
    expect(wantedFrom("everyone")).toBe("EVERYONE");
    expect(wantedFrom("ONLY_ME")).toBe("");
  });
});

describe("the school decides", () => {
  it("sends the same piece back with a comment, and keeps the text that was sent", async () => {
    await decide({ action: "SEND_BACK", comment: " Which days? " });
    const [where, change] = SchoolMagazineArticle.findOneAndUpdate.mock.calls[0];
    expect(where).toMatchObject({ _id: "w1", school: "school", submittedAt: sent.submittedAt });
    expect(change.$set).toMatchObject({ status: "REJECTED", reviewNote: "Which days?", showOnSchoolWall: false, sentBack: { content: "Five days." } });
    expect(change.$push.comments).toMatchObject({ role: "TEACHER", name: "Maya Gurung", text: "Which days?" });
    expect(notifyWritingSentBack).toHaveBeenCalledWith(expect.objectContaining({ schoolId: "school", comment: "Which days?" }));
  });

  it("must say what to change", async () => {
    await expect(decide({ action: "SEND_BACK", comment: " " })).rejects.toThrow("Write what the student should change.");
    expect(SchoolMagazineArticle.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it("may choose fewer readers than the student asked for, never more", async () => {
    await expect(decide({ action: "PUBLISH_FOR", readers: "SCHOOL" })).resolves.toMatchObject({ message: "Published for your school" });
    await expect(decide({ action: "PUBLISH_FOR", readers: "EVERYONE" }, { ...sent, wantedReaders: "SCHOOL" })).rejects.toThrow("only your school");
    await expect(decide({ action: "PUBLISH_FOR", readers: "" })).rejects.toThrow("Choose who can read it.");
  });

  it("never decides about a version it did not read", async () => {
    SchoolMagazineArticle.findOneAndUpdate.mockReturnValue({ lean: async () => null });
    await expect(decide({ action: "PUBLISH_FOR", readers: "SCHOOL", sentAt: "2026-12-30" })).rejects.toThrow("The student changed this writing.");
  });

  it("leaves magazine writing to the magazine", async () => {
    await expect(decide({ action: "HIDE" }, { ...sent, submissionSource: "MAGAZINE" })).rejects.toThrow("Magazine tab");
  });

  it("signs a school's comment as the school", () => {
    expect(newComment({ user: { id: "x", role: "SCHOOL_ADMIN", name: "Green Hill" } }, "Good").name).toBe("Your school");
    expect(newComment(teacher, "  ")).toBeNull();
    expect(() => newComment(teacher, "x".repeat(1001))).toThrow("1000");
  });
});

describe("the student asks for more readers", () => {
  const piece = (fields) => ({ ...fields, set(next) { Object.assign(this, next); } });

  it("asks the school, or shares at once in Grades 11 and 12", () => {
    const asked = piece(sharedWith("SCHOOL"));
    expect(changeReaders(asked, "ASK_EVERYONE", false)).toBe("Your school was asked");
    expect(asked).toMatchObject({ status: "SUBMITTED", showOnSchoolWall: true, isPublished: false, wantedReaders: "EVERYONE" });
    const shared = piece(sharedWith("SCHOOL"));
    changeReaders(shared, "ASK_EVERYONE", true);
    expect(readersNow(shared)).toBe("EVERYONE");
  });

  it("cannot use it to skip the school", () => {
    expect(() => changeReaders(piece({ status: "DRAFT" }), "ASK_EVERYONE", false)).toThrow("Share it with your school first.");
    expect(changeReaders(piece({}), "MAKE_PRIVATE", false)).toBe("");
  });
});

describe("marked changes", () => {
  it("marks only the words that changed", () => {
    expect(markChanges("Every mornning at seven.\nThe end.", "Every morning at seven.\nThe end.")).toEqual([
      { kind: "same", text: "Every " },
      { kind: "removed", text: "mornning" },
      { kind: "added", text: "morning" },
      { kind: "same", text: " at seven.\nThe end." },
    ]);
  });

  it("gives back both texts whole, also long ones", () => {
    const before = Array.from({ length: 3000 }, (_, n) => `word${n}`).join(" ");
    const after = before.replace("word5 ", "").replace("word2990", "new");
    const text = (kind) => markChanges(before, after).filter((part) => part.kind !== kind).map((part) => part.text).join("");
    expect(text("removed")).toBe(after);
    expect(text("added")).toBe(before);
  });

  it("knows when nothing changed", () => {
    expect(hasChanges(null, sent)).toBe(false);
    expect(hasChanges({ title: "Haze", content: "Five days." }, sent)).toBe(false);
    expect(hasChanges({ title: "Haze", content: "Six days." }, sent)).toBe(true);
  });
});
