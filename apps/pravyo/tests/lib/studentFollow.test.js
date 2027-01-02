import { getRoleNavigationLinks } from "@/components/navigation/appNavigation";
import FollowNumbers from "@/components/connections/FollowNumbers";
import { ConnectionList } from "@/components/connections/Connections";
import WritingCard from "@/components/writing/WritingCard";
import { PeopleRows } from "@/components/chat/FollowButton";
import { FollowersFound } from "@/components/chat/StudentChats";
import { Found } from "@/components/student/StudentSearch";
import { RoomView } from "@/components/chat/ChatRoom";
import { canHearChat, chatChannel, maySee } from "@/lib/chat/chatRules";
import { PRAAVYO_HOUSE, levelOf, namesOtherApp, sameLevel, tieState, waitsForMe } from "@/lib/chat/followRules";
import { followedFirst } from "@/lib/writing/writers";
import { actions, draw, words } from "../helpers/drawnScreen";

jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null }) }));
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn() }) }));

describe("students without a school", () => {
  it("are kept apart: children, older students and bachelor students", () => {
    expect(["Grade 5", "Nursery", ""].map(levelOf)).toEqual(["", "", ""]);
    expect(["Grade 6", "Grade 8", "Grade 9", "Grade 12"].map(levelOf)).toEqual(["MIDDLE", "MIDDLE", "SECONDARY", "SECONDARY"]);
    // "1st year" must never read as Grade 1, nor as a school grade.
    expect(levelOf("Bachelor - 1st year")).toBe("COLLEGE");
    expect(sameLevel("Grade 10", "Bachelor - 1st year")).toBe(false);
    expect(sameLevel("Grade 5", "Grade 5")).toBe(false);
  });

  it("follow at once, are connected when both do, and a Not now is never told", () => {
    const view = (tie) => [tieState(tie, "me"), tieState(tie, "you")];
    expect(view(null)).toEqual(["NONE", "NONE"]);
    expect(view({ follows: ["me"] })).toEqual(["FOLLOWING", "FOLLOWER"]);
    expect(view({ follows: ["me", "you"] })).toEqual(["CONNECTED", "CONNECTED"]);
    expect(view({ follows: ["me"], answered: ["you"] })).toEqual(["FOLLOWING", "FOLLOWER"]);
    expect([waitsForMe({ follows: ["me"] }, "you"), waitsForMe({ follows: ["me"], answered: ["you"] }, "you"), waitsForMe({ follows: ["me"] }, "me")]).toEqual([true, false, false]);
    // A block is over everything else.
    expect(view({ follows: ["me", "you"], blocked: ["you"] })).toEqual(["CLOSED", "BLOCKED"]);
  });

  it("lose the chat as soon as one stops following", () => {
    const me = { _id: "me", school: PRAAVYO_HOUSE, grade: "Grade 9" };
    const chat = { kind: "PAIR", school: PRAAVYO_HOUSE, members: ["me", "you"] };
    expect(maySee(chat, me, new Map([["you", "You"]]))).toBe(true);
    expect(maySee(chat, me, new Map())).toBe(false);
  });

  it("hear only their own channel", () => {
    const alone = { role: "STUDENT", independent: true };
    expect(canHearChat(chatChannel(PRAAVYO_HOUSE), alone)).toBe(true);
    expect(canHearChat(chatChannel("s1"), alone)).toBe(false);
    expect(canHearChat(chatChannel(PRAAVYO_HOUSE), { role: "STUDENT", schoolId: "s1" })).toBe(false);
  });

  it("stay on Praavyo", () => {
    for (const text of ["add me on WhatsApp", "my insta is sita", "Face book?"]) expect([text, namesOtherApp(text)]).toEqual([text, true]);
    for (const text of ["for instance", "the installation", "I like snap peas"]) expect([text, namesOtherApp(text)]).toEqual([text, false]);
  });

  it("have Messages in the menu from Grade 6", () => {
    const has = (messages) => getRoleNavigationLinks("STUDENT", { independent: true, messages }).some(({ href }) => href === "/student/messages");
    expect([has(true), has(false)]).toEqual([true, false]);
  });
});

const person = { grade: "Grade 9", headline: "", photoUrl: "" };
const asmi = { ...person, id: "a", name: "Asmi Rai" };
const maya = { ...person, id: "b", name: "Maya Lama" };

it("lists students to follow, each with the button", () => {
  const rows = draw(<PeopleRows people={[{ ...asmi, state: "NONE" }, { ...maya, state: "FOLLOWING" }]} />);
  expect(actions(rows).filter((one) => /Follow/.test(one))).toEqual(["Follow", "Following"]);
});

it("has Follow in the search results, only where it is possible", () => {
  const row = { href: "/people/a", mark: null, about: "Grade 9" };
  const found = draw(<Found title="Students" rows={[{ ...row, id: "a", name: "Asmi Rai", follow: "NONE" }, { ...row, id: "b", name: "Maya Lama", follow: "FOLLOWER" }, { ...row, id: "c", name: "Sita Sharma", follow: "" }]} />);
  expect(actions(found)).toEqual(["Asmi Rai Grade 9", "Follow", "Maya Lama Grade 9", "Follow back", "Sita Sharma Grade 9"]);
});

it("finds a follower in Messages, with Follow back until both follow", () => {
  const found = draw(<FollowersFound people={[{ ...asmi, state: "FOLLOWER", canWrite: true }, { ...maya, grade: "Bachelor", state: "CONNECTED", canWrite: false }]} onDone={jest.fn()} />);
  expect(actions(found).filter((one) => /Follow|Message/.test(one))).toEqual(["Follow back", "Following"]);
  expect(words(found)).toContain("after you follow back");
  expect(draw(<FollowersFound people={[]} />)).toBe("");
});

describe("Connections", () => {
  const data = { closed: false, blocked: [], fresh: [{ ...asmi, state: "FOLLOWER", waits: true }], followers: [{ ...asmi, state: "FOLLOWER" }, { ...maya, state: "CONNECTED", canWrite: true }], following: [{ ...maya, state: "CONNECTED", canWrite: true }] };
  const list = (tab, more) => draw(<ConnectionList tab={tab} data={{ ...data, ...more }} onDone={jest.fn()} />);

  it("has a place for each: answer, followers, following", () => {
    expect(actions(list("new")).slice(1)).toEqual(["Follow back", "Not now"]);
    expect(actions(list("followers")).filter((one) => /Follow|Message/.test(one))).toEqual(["Follow back", "Message"]);
    expect(words(list("followers"))).toContain("Connected");
    expect(actions(list("following")).filter((one) => /^Follow|Message/.test(one))).toEqual(["Following"]);
  });

  it("has no Message where the two may not write", () => {
    expect(actions(list("followers", { followers: [{ ...maya, state: "CONNECTED", canWrite: false }] })).join()).not.toContain("Message");
  });

  it("says what to do when a list is empty, and keeps the blocked ones apart", () => {
    expect(words(list("new", { fresh: [] }))).toContain("Nobody new");
    expect(words(list("followers", { followers: [], blocked: [{ ...asmi, state: "BLOCKED" }] }))).toContain("Blocked (1)");
  });

  it("stands in the menu of students without a school only", () => {
    const has = (options) => getRoleNavigationLinks("STUDENT", options).some(({ href }) => href === "/student/connections");
    expect([has({ independent: true }), has({ independent: true, messages: false }), has({})]).toEqual([true, true, false]);
  });
});

it("shows both numbers, and links them only for whoever may open the lists", () => {
  expect(words(draw(<FollowNumbers numbers={{ followers: 1, following: 8 }} />))).toBe("1 follower 8 following");
  expect(actions(draw(<FollowNumbers numbers={{ followers: 12, following: 8 }} hrefs={{ followers: "/a", following: "/b" }} />))).toEqual(["12 followers", "8 following"]);
  expect(draw(<FollowNumbers numbers={null} />)).toBe("");
});

it("has the name and Follow on the Wall, and nothing of it for a school's student", () => {
  const article = { id: "w", title: "Rain", content: "It rained.", authorStudent: { name: "Asmi Rai", grade: "Grade 9" } };
  const card = (writer) => actions(draw(<WritingCard feedLayout href="/w" article={{ ...article, writer }} />));
  expect(card({ id: "a", href: "/people/a", state: "NONE" })).toEqual(["AR Asmi Rai Grade 9", "Follow", "Rain It rained."]);
  expect(card(undefined)).toHaveLength(1);
});

it("puts new writing by followed people first, and only that", () => {
  const now = Date.parse("2027-01-02T00:00:00Z");
  const card = (id, state, publishedAt) => ({ id, writer: { state }, publishedAt });
  const cards = [card("1", "NONE", "2027-01-01"), card("2", "FOLLOWER", "2027-01-01"), card("3", "FOLLOWING", "2026-12-30"), card("4", "CONNECTED", "2026-11-01")];
  expect(followedFirst(cards, now).map(({ id }) => id)).toEqual(["3", "1", "2", "4"]);
});

it("warns about strangers in every chat", () => {
  const room = (alone) => words(draw(<RoomView act={jest.fn()} chat={{ id: "c", kind: "PAIR", name: "Asmi Rai", people: 2, stopped: "", members: [], canAdd: [], alone, messages: [{ id: "1", text: "Hello", createdAt: "2027-01-01T05:00:00Z", mine: false, name: "Asmi Rai" }] }} />));
  expect(room(true)).toContain("do not meet alone");
  expect(room(false)).not.toContain("do not meet alone");
});
