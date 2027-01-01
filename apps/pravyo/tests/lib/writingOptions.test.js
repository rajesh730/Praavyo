// The ⋮ options of a piece of writing, and the tabs above the list. On a
// phone every option must be reachable (owner, 2026-12-24).
import { listedTabs, writingOptions } from "@/components/student/StudentWritingWorkspace";

const names = (writing) => writingOptions(writing, {}).options.map((option) => option.label);
const draft = { id: "w1", title: "My poem", status: "DRAFT" };
const onWall = { id: "w2", title: "Dashain", status: "SUBMITTED", showOnSchoolWall: true };
const onHomepage = { id: "w3", title: "My school", status: "APPROVED", isPublished: true, showOnSchoolWall: true };

describe("the options of a piece of writing", () => {
  it("offers everything for a private piece", () => {
    expect(names(draft)).toEqual(["Read", "Edit", "Share", "Delete"]);
    expect(names({ ...draft, independent: true })).toEqual(["Read", "Edit", "Share", "Delete"]);
  });

  it("offers every way back from where a piece is shown", () => {
    expect(names(onWall)).toEqual(["Read", "Edit", "Ask to share with everyone", "Make it only mine", "Delete"]);
    expect(names(onHomepage)).toEqual(["Read", "Share only with my school", "Make it only mine", "Delete"]);
  });

  it("says in one short line why a published piece cannot be edited, and only then", () => {
    expect(writingOptions(onHomepage, {}).note).toBe("To change it, make it only yours first, then send it again.");
    expect(writingOptions(onWall, {}).note).toBe("");
    expect(writingOptions(draft, {}).note).toBe("");
  });

  it("lets a student take back what the school is still reading, and change what came back", () => {
    expect(names({ ...draft, status: "SUBMITTED" })).toEqual(["Read", "Edit", "Take it back", "Delete"]);
    expect(names({ ...draft, status: "REJECTED" })).toEqual(["Read", "Change it", "Delete"]);
  });

  it("does not ask twice, and Grades 11 and 12 do not ask at all", () => {
    expect(names({ ...onWall, wantedReaders: "EVERYONE" })).not.toContain("Ask to share with everyone");
    const direct = writingOptions(onHomepage, { direct: true }).options.map((option) => option.label);
    expect(direct).toContain("Edit");
    expect(writingOptions(onWall, { direct: true }).options.map((option) => option.label)).toContain("Share with everyone");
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
    expect(did).toEqual([["read", "w3"], ["ONLY_SCHOOL", "w3"], ["MAKE_PRIVATE", "w3"], ["delete", "w3"]]);
    expect(options.at(-1).danger).toBe(true);
  });
});

describe("the tabs above the writing", () => {
  const labels = (...args) => listedTabs(...args).map(([, label]) => label);

  it("lists only what the student has", () => {
    expect(labels([draft, onWall], "ALL")).toEqual(["All", "Others can read", "Only me"]);
    expect(labels([{ ...draft, independent: true }, { ...draft, independent: true, status: "APPROVED" }], "ALL")).toEqual(["All", "Others can read", "Only me"]);
  });

  it("shows no tabs when they would all list the same pieces", () => {
    expect(labels([draft, draft], "ALL")).toEqual([]);
  });

  it("keeps the open tab when its last piece leaves it", () => {
    expect(labels([onWall], "DRAFT")).toEqual(["All", "Others can read", "Only me"]);
  });
});
