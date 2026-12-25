// Who has read a notice, and the families the school has to tell itself.
import NoticeDelivery, { followUpGroups, sendAgainQuestion } from "@/components/notices/NoticeDelivery";
import { actions, draw, linkTo, words } from "../helpers/drawnScreen";

jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null, status: "unauthenticated" }) }));
jest.mock("@/lib/client/useCalendarPreference", () => ({ __esModule: true, default: () => ({ calendar: "BS" }) }));

const nothing = () => {};
const family = (patch) => ({
  receiptKey: "p1:s1", parentId: "p1", studentId: "s1", studentName: "Aarav Adhikari", grade: "Grade 1",
  guardianName: "Sunita Adhikari", relationshipType: "MOTHER", phone: "9800000001", ...patch,
});
const delivery = ({ notice, metrics, followUp = [] } = {}) => ({
  notice: { id: "n1", title: "School closed on Friday", priority: "NORMAL", requiresAcknowledgement: false, requiresConsent: false, publishedAt: "2026-12-20T09:00:00Z", ...notice },
  metrics: { guardians: 139, opened: 45, digitalUnread: 0, emailAvailable: 0, offlineFollowUp: 0, acknowledged: 0, consentYes: 0, consentNo: 0, ...metrics },
  followUp,
});
const screen = (data, more) => draw(<NoticeDelivery {...delivery(data)} onSend={nothing} onPaper={nothing} {...more} />);

it("says in one line how many have read it, without boxes of numbers", () => {
  const text = words(screen());
  expect(text).toContain("45 of 139 parents have read it");
  expect(text).not.toMatch(/Digital|Guardians|Email available|Offline|\b0\b/);
});

it("gives the answers only of a notice that asks for one", () => {
  expect(words(screen({ metrics: { acknowledged: 12 } }))).not.toContain("confirmed");
  expect(words(screen({ notice: { requiresAcknowledgement: true }, metrics: { acknowledged: 12 } }))).toContain("12 confirmed");
  const asked = words(screen({ notice: { requiresConsent: true }, metrics: { consentYes: 10, consentNo: 0 } }));
  expect(asked).toContain("10 said yes");
  expect(asked).not.toContain("said no");
});

it("groups the families to tell by grade, in the order of the school", () => {
  const rows = ["Grade 10", "Grade 2", "Nursery", "Grade 2"].map((grade, at) => family({ grade, receiptKey: `r${at}` }));
  expect(followUpGroups(rows).map(([grade, list]) => [grade, list.length])).toEqual([["Nursery", 1], ["Grade 2", 2], ["Grade 10", 1]]);
});

it("names each family once, with the number to ring and one button", () => {
  const html = screen({ followUp: [family(), family({ receiptKey: "p2:s2", studentName: "Sita Rai", guardianName: "Hari Rai", relationshipType: "", phone: "" })] });
  expect(words(html)).toContain("Grade 1 2");
  expect(words(html)).toContain("Sunita Adhikari, Mother");
  expect(linkTo(html, "9800000001")).toBe("tel:9800000001");
  expect(words(html)).not.toContain("No phone number");
  expect(actions(html).filter((name) => name === "Paper given")).toHaveLength(2);
});

it("prints every family, also those the screen has not shown yet", () => {
  const html = screen({ followUp: Array.from({ length: 25 }, (_, at) => family({ receiptKey: `r${at}` })) });
  expect(html.match(/<li\b/g)).toHaveLength(25);
  expect(html.match(/hidden print:flex/g)).toHaveLength(5);
  expect(actions(html)).toContain("Show 5 more");
  expect(actions(html)).toContain("Print list");
});

it("says when nobody is left to tell, and offers nothing to print", () => {
  const html = screen();
  expect(words(html)).toContain("Nobody is left to tell by phone or paper");
  expect(actions(html)).toEqual(["Send again"]);
});

it("asks before every parent's phone rings a second time", () => {
  expect(sendAgainQuestion({ guardians: 139, opened: 45 })).toEqual({
    title: "Send this notice again?", message: "All 139 parents get the alert again, also the 45 who have read it.", confirmLabel: "Send again", tone: "warning",
  });
  expect(sendAgainQuestion({ guardians: 1, opened: 0 }).message).toBe("1 parent gets the alert again.");
});
