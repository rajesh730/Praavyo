// The same notice sent twice, or to two groups, stands once in a list.
import { foldRepeats, seenRows } from "@/lib/notices/repeatedNotices";

const magazine = (id, publishedAt, more = {}) => ({ id, title: "Your school magazine is live", message: "Read it now.", publishedAt, isRead: false, ...more });

describe("notices sent more than once", () => {
  it("shows the newest copy once and remembers the others", () => {
    const rows = foldRepeats([
      magazine("c", "2026-12-20T09:00:00Z"),
      magazine("b", "2026-12-20T08:30:00Z"),
      { id: "x", title: "Holiday", message: "No school on Friday.", publishedAt: "2026-12-20T08:00:00Z", isRead: true },
      magazine("a", "2026-12-20T07:00:00Z"),
    ]);
    expect(rows.map((row) => row.id)).toEqual(["c", "x"]);
    expect(rows[0].copies.map((copy) => copy.id)).toEqual(["b", "a"]);
    expect(rows[1].copies).toEqual([]);
  });

  it("treats a reminder on another day in Nepal as a new notice", () => {
    // 18:00 UTC is still the 20th in Nepal, 18:30 UTC is already the 21st.
    const rows = foldRepeats([magazine("c", "2026-12-20T18:30:00Z"), magazine("b", "2026-12-20T18:00:00Z"), magazine("a", "2026-12-20T02:00:00Z")]);
    expect(rows.map((row) => row.id)).toEqual(["c", "b"]);
  });

  it("keeps notices apart when the words or the place they open differ", () => {
    expect(foldRepeats([magazine("a", "2026-12-20T09:00:00Z"), magazine("b", "2026-12-20T09:00:00Z", { message: "Read it tomorrow." })])).toHaveLength(2);
    expect(foldRepeats([magazine("a", "2026-12-20T09:00:00Z", { href: "/student/events/1" }), magazine("b", "2026-12-20T09:00:00Z", { href: "/student/events/2" })])).toHaveLength(2);
  });

  it("counts as read once one copy was read", () => {
    const [row] = foldRepeats([magazine("b", "2026-12-20T09:00:00Z"), magazine("a", "2026-12-20T08:00:00Z", { isRead: true })]);
    expect(row.isRead).toBe(true);
  });

  it("never folds away a notice that needs an answer", () => {
    const rows = foldRepeats([magazine("b", "2026-12-20T09:00:00Z", { needsAnswer: true }), magazine("a", "2026-12-20T08:00:00Z", { needsAnswer: true })]);
    expect(rows.map((row) => row.id)).toEqual(["b", "a"]);
  });

  it("changes nothing in the list it is given", () => {
    const given = [magazine("b", "2026-12-20T09:00:00Z"), magazine("a", "2026-12-20T08:00:00Z", { isRead: true })];
    foldRepeats(given);
    expect(given[0]).toEqual(magazine("b", "2026-12-20T09:00:00Z"));
  });
});

describe("a list that marks everything read when it opens", () => {
  it("keeps showing what was new until the page is left", () => {
    const newIds = new Set();
    const first = seenRows([magazine("b", "2026-12-20T09:00:00Z", { noticeType: "MAGAZINE" }), magazine("a", "2026-12-19T09:00:00Z", { noticeType: "MAGAZINE", isRead: true })], newIds);
    expect(first.map((row) => [row.id, row.isRead, row.isNew])).toEqual([["b", true, true], ["a", true, false]]);
    // The page refreshes itself: the server now says everything is read.
    const again = seenRows(first.map((row) => ({ ...row, isNew: undefined })), newIds);
    expect(again.map((row) => row.isNew)).toEqual([true, false]);
  });
});
