import { getRoleNavigationLinks } from "@/components/navigation/appNavigation";
import { FollowAsks, PeopleRows } from "@/components/chat/FollowButton";
import { Found } from "@/components/student/StudentSearch";
import { RoomView } from "@/components/chat/ChatRoom";
import { canHearChat, chatChannel, maySee } from "@/lib/chat/chatRules";
import { PRAAVYO_HOUSE, levelOf, namesOtherApp, sameLevel, tieState } from "@/lib/chat/followRules";
import { actions, draw, words } from "../helpers/drawnScreen";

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

  it("are friends only when both follow, and a No is never told", () => {
    const view = (tie) => [tieState(tie, "me"), tieState(tie, "you")];
    expect(view(null)).toEqual(["NONE", "NONE"]);
    expect(view({ follows: ["me"] })).toEqual(["ASKED", "ASKS"]);
    expect(view({ follows: ["me", "you"] })).toEqual(["FRIENDS", "FRIENDS"]);
    expect(view({ follows: ["me"], saidNo: ["you"] })).toEqual(["ASKED", "NONE"]);
    expect(view({ follows: [], saidNo: ["you"] })).toEqual(["CLOSED", "NONE"]);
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

it("lists students to follow, each with the button", () => {
  const person = { grade: "Grade 9", headline: "", photoUrl: "" };
  const rows = draw(<PeopleRows people={[{ ...person, id: "a", name: "Asmi Rai", state: "NONE" }, { ...person, id: "b", name: "Maya Lama", state: "ASKED" }]} />);
  expect(actions(rows).filter((one) => /Follow/.test(one))).toEqual(["Follow", "Following"]);
});

it("has Follow in the search results, only where it is possible", () => {
  const row = { href: "/people/a", mark: null, about: "Grade 9" };
  const found = draw(<Found title="Students" rows={[{ ...row, id: "a", name: "Asmi Rai", follow: "NONE" }, { ...row, id: "b", name: "Maya Lama", follow: "ASKS" }, { ...row, id: "c", name: "Sita Sharma", follow: "" }]} />);
  expect(actions(found)).toEqual(["Asmi Rai Grade 9", "Follow", "Maya Lama Grade 9", "Follow back", "Not now", "Sita Sharma Grade 9"]);
});

it("answers a follow in the list, and warns about strangers in every chat", () => {
  const asks = draw(<FollowAsks asks={[{ id: "a", name: "Asmi Rai", grade: "Grade 9" }]} onDone={jest.fn()} />);
  expect(words(asks)).toContain("Asmi Rai followed you Grade 9");
  expect(actions(asks)).toEqual(["Asmi Rai", "Follow back", "Not now"]);
  const room = (alone) => words(draw(<RoomView act={jest.fn()} chat={{ id: "c", kind: "PAIR", name: "Asmi Rai", people: 2, stopped: "", members: [], canAdd: [], alone, messages: [{ id: "1", text: "Hello", createdAt: "2027-01-01T05:00:00Z", mine: false, name: "Asmi Rai" }] }} />));
  expect(room(true)).toContain("do not meet alone");
  expect(room(false)).not.toContain("do not meet alone");
});
