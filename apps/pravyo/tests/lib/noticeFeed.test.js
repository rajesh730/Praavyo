// One list of notices for students, teachers and schools. On a phone the
// words get the width of the screen; the link stands under them, not beside.
import NoticeFeed, { NoticeRow } from "@/components/notices/NoticeFeed";
import useShowMore from "@pravyo/ui/showMore";
import { actions, draw, linkTo, words } from "../helpers/drawnScreen";

jest.mock("next-auth/react", () => ({ useSession: () => ({ status: "authenticated", data: { user: {} } }) }));
jest.mock("@/lib/client/useCalendarPreference", () => ({ __esModule: true, default: () => ({ calendar: "BS" }) }));

const notice = (more = {}) => ({
  id: "n1", noticeType: "EVENT", title: "New event: Quiz 2083", message: "Schools can review the invitation and decide.",
  publishedAt: "2026-12-20T09:00:00Z", isRead: true, href: "/student/events/e1?tab=notices", event: { id: "e1", title: "Quiz 2083" }, ...more,
});
const feed = (notices, more = {}) => draw(<NoticeFeed notices={notices} ownPage="/student/notices" {...more} />);

describe("a notice in the list", () => {
  it("has its link under the message, in the same column", () => {
    const html = feed([notice()]);
    expect(linkTo(html, "Open event")).toBe("/student/events/e1?tab=notices");
    const column = /<div class="min-w-0 flex-1">(.*)<\/div><\/li>/s.exec(html)[1];
    expect(column.indexOf("Open event")).toBeGreaterThan(column.indexOf("Schools can review"));
  });

  it("says each thing once", () => {
    expect(words(feed([notice()])).match(/Quiz 2083/g)).toHaveLength(1);
    expect(words(feed([notice({ title: "The place has changed" })])).match(/Quiz 2083/g)).toHaveLength(1);
    expect(words(feed([notice({ noticeType: "GENERAL", from: "Praavyo", event: null, href: "/student/notices", title: "Hello" })])).match(/Praavyo/g)).toHaveLength(1);
  });

  it("has no link when it opens nothing else", () => {
    for (const href of ["/student/notices", "#", "", undefined]) expect(feed([notice({ href })])).not.toContain("<a");
  });

  it("names what the link opens", () => {
    const name = (href) => actions(feed([notice({ href })])).at(-1);
    expect(name("/school/dashboard?tab=platform-events")).toBe("Open event");
    expect(name("/student/magazine")).toBe("Open magazine");
    expect(name("/teacher/trainings/t1")).toBe("Open training");
    expect(name("/student/writing")).toBe("Open");
  });

  it("offers the translation with the whole message, not on every row", () => {
    expect(words(feed([notice()]))).not.toContain("Translate");
    const html = draw(<NoticeRow notice={{ ...notice(), copies: [] }} open onToggle={() => {}} ownPage="" />);
    expect(words(html)).toContain("Translate");
    expect(html).not.toContain("line-clamp");
  });

  it("marks what is new, also after the page itself marked it read", () => {
    expect(words(feed([notice({ isRead: false })]))).toContain("New");
    expect(words(feed([notice({ isNew: true })]))).toMatch(/\bNew\b(?! event)/);
    expect(words(feed([notice({ title: "Holiday" })]))).not.toMatch(/\bNew\b/);
  });
});

describe("a long list of notices", () => {
  const many = Array.from({ length: 25 }, (_, index) => notice({ id: `n${index}`, title: `Notice ${index}`, event: null }));

  it("shows a repeated notice once", () => {
    expect(feed([notice({ id: "b" }), notice({ id: "a" })]).match(/<li/g)).toHaveLength(1);
  });

  it("starts with the newest twenty and says how many follow", () => {
    const html = feed(many);
    expect(html.match(/<li/g)).toHaveLength(20);
    expect(actions(html)).toContain("Show 5 more");
  });

  it("has no such button when everything is shown", () => {
    const List = ({ rows }) => { const [shown, more] = useShowMore(rows, 3); return <>{shown.join(" ")}{more}</>; };
    expect(actions(draw(<List rows={["a", "b", "c"]} />))).toEqual([]);
    expect(actions(draw(<List rows={["a", "b", "c", "d", "e", "f", "g"]} />))).toEqual(["Show 3 more"]);
  });
});
