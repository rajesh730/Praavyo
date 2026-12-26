// The school's magazines: one row each, and one page to fill and publish one.
import MagazineIssueList, { askBefore, issueOptions } from "@/components/school/MagazineIssueList";
import MagazineIssueDetail, { sentWriting } from "@/components/school/MagazineIssueDetail";
import { clearRememberedState, rememberValue } from "@pravyo/ui/rememberedState";
import { actions, draw, words } from "../helpers/drawnScreen";

jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
jest.mock("@/lib/client/useCalendarPreference", () => ({ __esModule: true, default: () => ({ calendar: "BS" }) }));
jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: () => false }));

const nothing = () => {};
afterEach(clearRememberedState);

const issue = (patch) => ({
  id: "m1", title: "First School Magazine", status: "DRAFT", acceptingSubmissions: true, articleCount: 2, showOnHome: false,
  weekStart: "2026-08-11T00:00:00Z", publishedAt: null, writingOpenedAt: "2026-08-12T00:00:00Z", ...patch,
});
const published = (patch) => issue({ status: "PUBLISHED", acceptingSubmissions: false, publishedAt: "2026-09-11T00:00:00Z", ...patch });
const labels = (item) => issueOptions(item, nothing).map(({ label }) => label);

describe("the list of magazines", () => {
  const list = (issues) => draw(<MagazineIssueList issues={issues} onCreate={nothing} onOpen={nothing} onDo={nothing} />);

  it("has one button to start one, and one row to open each", () => {
    const html = list([issue()]);
    expect(actions(html)).toEqual(["New magazine", "First School Magazine Writing open Shrawan 26, 2083 · 2 pieces", ""]);
    expect(html).not.toMatch(/<select|role="switch"|role="tab"/);
  });

  it("splits what is still being made from what is out, when there are both", () => {
    const html = list([issue(), published({ id: "m2", title: "Old Magazine" })]);
    expect(actions(html).slice(1, 3)).toEqual(["Being made 1", "Published 1"]);
    expect(words(html)).not.toContain("Old Magazine");
  });

  it("shows the published ones when none is being made", () => {
    expect(words(list([published({ showOnHome: true })]))).toContain("First School Magazine Published Bhadra 26, 2083 · 2 pieces · On the home page");
  });

  it("never opens on an empty list while there is a magazine", () => {
    rememberValue("magazine:issue-view", "published");
    rememberValue("magazine:issue-year", "2019");
    expect(words(list([issue()]))).toContain("First School Magazine Writing open");
  });

  it("asks for a school year only when there is more than one", () => {
    expect(list([issue(), issue({ id: "m2" })])).not.toContain("<select");
    expect(words(list([issue(), issue({ id: "m2", weekStart: "2025-08-11T00:00:00Z" })]))).toContain("All years 2083 2082");
  });

  it("says how to start when there is none", () => {
    expect(words(list([]))).toContain("No magazine yet");
  });
});

describe("what a school can do with a magazine", () => {
  it("fits what it is now", () => {
    expect(labels(issue())).toEqual(["Publish to students", "Stop taking writing", "Delete"]);
    expect(labels(issue({ acceptingSubmissions: false, articleCount: 0 }))).toEqual(["Let students send writing", "Delete"]);
    expect(labels(published())).toEqual(["Show on the home page", "Unpublish", "Delete"]);
    expect(labels(published({ showOnHome: true }))[0]).toBe("Take off the home page");
  });

  it("asks before the whole school gets a notice, and only then", () => {
    expect(askBefore("CREATE").message).toBe("Students, teachers and parents get a notice that it is coming.");
    expect(askBefore("PUBLISH", issue()).title).toBe("Publish First School Magazine?");
    expect(askBefore("PUBLISH", issue()).message).toContain("They get a notice.");
    // Published again after a change: the first notice shows again, no new one is sent.
    expect(askBefore("PUBLISH", issue({ announced: true })).message).not.toContain("notice");
    expect(askBefore("OPEN_WRITING", issue({ writingOpenedAt: null }))).toBeTruthy();
    expect(askBefore("OPEN_WRITING", issue())).toBeNull();
    expect(askBefore("CLOSE_WRITING", issue())).toBeNull();
    expect(askBefore("DELETE", issue()).message).toBe("The student writing in it is not deleted.");
  });
});

describe("one magazine", () => {
  const piece = (id, patch) => ({ id, title: `Piece ${id}`, authorStudent: { name: "Asmita Khadka", grade: "Grade 10" }, submissionSource: "MAGAZINE", ...patch });
  const page = (item, inside = [], sent = []) => draw(<MagazineIssueDetail issue={item} inside={inside} sent={sent} onBack={nothing} onDo={nothing} onRename={nothing} onRead={nothing} onAction={nothing} />);

  it("says what it is once, with one main button", () => {
    const html = page(issue(), [piece("1"), piece("2")]);
    expect(actions(html)).toEqual(["All magazines", "", "Publish to students", "", "Piece 1 Asmita Khadka · Grade 10", "", "Piece 2 Asmita Khadka · Grade 10", ""]);
    expect(words(html)).toContain("In this magazine 2");
    expect(words(html)).not.toMatch(/Sent by students|\(2\)|teachers and school can review/);
  });

  it("offers what students sent, to add with one tap", () => {
    const html = page(issue({ articleCount: 0 }), [], [piece("3")]);
    expect(words(html)).toContain("Sent by students 1");
    expect(actions(html)).toContain("Add");
    expect(actions(html)).not.toContain("Publish to students");
    expect(words(html)).toContain("Add the ones you want, then publish it.");
    expect(words(html)).not.toMatch(/In this magazine|Nothing/);
  });

  it("says why it is empty, by whether students can send to it", () => {
    expect(words(page(issue({ articleCount: 0 })))).toContain("Nothing sent yet");
    const closed = page(issue({ articleCount: 0, acceptingSubmissions: false }));
    expect(words(closed)).toContain("Students cannot send writing to it yet");
    expect(actions(closed)).toContain("Let students send writing");
  });

  it("is closed for changes once it is out", () => {
    const html = page(published(), [piece("1")]);
    expect(actions(html)).toContain("Unpublish");
    expect(words(html)).toContain("Unpublish it to add writing.");
    expect(actions(html)).not.toContain("Publish to students");
  });
});

it("offers only writing sent for this magazine, or a recent piece sent to no magazine", () => {
  const now = new Date("2026-12-24T00:00:00Z");
  const sent = (patch) => ({ id: "x", submissionSource: "MAGAZINE", submittedAt: "2026-12-01T00:00:00Z", ...patch });
  const pick = (article) => sentWriting([article], issue(), now).length;
  expect(pick(sent({ requestedIssue: "m1", submittedAt: "2026-01-01T00:00:00Z" }))).toBe(1);
  expect(pick(sent({ requestedIssue: "m2" }))).toBe(0);
  expect(pick(sent())).toBe(1);
  expect(pick(sent({ submittedAt: "2026-09-01T00:00:00Z" }))).toBe(0);
  expect(pick(sent({ submissionSource: "SCHOOL_WALL" }))).toBe(0);
  expect(pick(sent({ isMagazinePublished: true }))).toBe(0);
});
