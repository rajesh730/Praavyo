// The ⋮ options of a piece of writing, and the tabs above the list. On a
// phone every option must be reachable (owner, 2026-12-24).
import { listedTabs, writingOptions } from "@/components/student/StudentWritingWorkspace";

const names = (writing) => writingOptions(writing, {}).options.map((option) => option.label);
const draft = { id: "w1", title: "My poem", status: "DRAFT" };
const onWall = { id: "w2", title: "Dashain", status: "SUBMITTED", showOnSchoolWall: true };
const onHomepage = { id: "w3", title: "My school", status: "APPROVED", isPublished: true, showOnSchoolWall: true };

describe("the options of a piece of writing", () => {
  it("offers everything for a private piece", () => {
    expect(names(draft)).toEqual(["Read", "Edit", "Post to school wall", "Delete"]);
    expect(names({ ...draft, independent: true })).toEqual(["Read", "Edit", "Make public", "Delete"]);
  });

  it("offers every way back from where a piece is shown", () => {
    expect(names(onWall)).toEqual(["Read", "Edit", "Make private", "Withdraw from school wall", "Delete"]);
    expect(names(onHomepage)).toEqual(["Read", "Make private", "Withdraw from school wall", "Withdraw from homepage", "Delete"]);
  });

  it("says in one short line why a published piece cannot be edited, and only then", () => {
    expect(writingOptions(onHomepage, {}).note).toBe("Make it private to edit it, then post it again.");
    expect(writingOptions(onWall, {}).note).toBe("");
    expect(writingOptions(draft, {}).note).toBe("");
  });

  it("keeps a piece from an earlier school out of the new school", () => {
    expect(names({ ...draft, isTransferredOut: true })).toEqual(["Read", "Edit", "Show on portfolio", "Delete"]);
    expect(names({ ...onHomepage, isTransferredOut: true })).toEqual(["Read", "Edit", "Hide from portfolio", "Delete"]);
  });

  it("does what it says", () => {
    const did = [];
    const { options } = writingOptions(onHomepage, {
      onRead: (writing) => did.push(["read", writing.id]),
      onStatusAction: (writing, action) => did.push([action, writing.id]),
      onDelete: (writing) => did.push(["delete", writing.id]),
    });
    options.forEach((option) => option.onSelect());
    expect(did).toEqual([["read", "w3"], ["MAKE_PRIVATE", "w3"], ["WITHDRAW_SCHOOL_WALL", "w3"], ["WITHDRAW_HOMEPAGE", "w3"], ["delete", "w3"]]);
    expect(options.at(-1).danger).toBe(true);
  });
});

describe("the tabs above the writing", () => {
  const labels = (...args) => listedTabs(...args).map(([, label]) => label);

  it("lists only what the student has", () => {
    expect(labels([draft, onWall], "ALL", true)).toEqual(["All", "Drafts", "Published"]);
    expect(labels([{ ...draft, independent: true }, { ...draft, independent: true, status: "APPROVED" }], "ALL", false)).toEqual(["All", "Private", "Public"]);
  });

  it("shows no tabs when they would all list the same pieces", () => {
    expect(labels([draft, draft], "ALL", true)).toEqual([]);
  });

  it("keeps the open tab when its last piece leaves it", () => {
    expect(labels([onWall], "DRAFT", true)).toEqual(["All", "Drafts", "Published"]);
  });
});
