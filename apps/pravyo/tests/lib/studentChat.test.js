import { mayWriteToOthers } from "@pravyo/core/gradeLevels";
import { getRoleNavigationLinks } from "@/components/navigation/appNavigation";
import { RoomView } from "@/components/chat/ChatRoom";
import MessageButton from "@/components/chat/MessageButton";
import { SchoolChatsView } from "@/components/chat/SchoolChats";
import { ReceiverRows, receivers } from "@/components/chat/SendInMessage";
import { ChatList, Classmates, ListTop } from "@/components/chat/StudentChats";
import { canHearChat, chatChannel, classKey, isChatChannel, isUnread, maySee, pairKey, whoRings, whyNotWrite } from "@/lib/chat/chatRules";
import { checkOwnWords } from "@/lib/writing/kindWords";
import { actions, buttonOf, draw, words } from "../helpers/drawnScreen";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn(), replace: jest.fn() }) }));
jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null }) }));

const me = { _id: "me", school: "s1", grade: "Grade 8" };
const mates = new Map([["asmi", "Asmi Rai"], ["bikash", "Bikash Thapa"]]);
const at = (minute) => new Date(Date.UTC(2027, 0, 1, 10, minute));

describe("who sees a chat", () => {
  it("starts from Grade 6, in the menu too", () => {
    expect(["Nursery", "5", "Grade 5", "", undefined].some(mayWriteToOthers)).toBe(false);
    expect(["Grade 6", "कक्षा ६", "12"].every(mayWriteToOthers)).toBe(true);
    const has = (messages) => getRoleNavigationLinks("STUDENT", { messages }).some(({ href }) => href === "/student/messages");
    expect([has(true), has(false)]).toEqual([true, false]);
  });

  it("is one class chat for a grade, however the grade is written", () => {
    expect(classKey({ school: "s1", grade: "8" })).toBe(classKey(me));
    expect(classKey({ school: "s2", grade: "Grade 8" })).not.toBe(classKey(me));
    expect(pairKey("a", "b")).toBe(pairKey("b", "a"));
  });

  it("never opens the chat of another class or another school", () => {
    const room = (school, grade) => ({ kind: "CLASS", school, key: classKey({ school, grade }), members: [] });
    expect(maySee(room("s1", "Grade 8"), me, mates)).toBe(true);
    expect(maySee(room("s1", "Grade 9"), me, mates)).toBe(false);
    expect(maySee(room("s2", "Grade 8"), me, mates)).toBe(false);
  });

  it("opens a group or a pair only to its own people, while they are classmates", () => {
    const group = (members, school = "s1") => ({ kind: "GROUP", school, members });
    expect(maySee(group(["me", "asmi"]), me, mates)).toBe(true);
    expect(maySee(group(["asmi", "bikash"]), me, mates)).toBe(false);
    expect(maySee(group(["me", "left-school"]), me, mates)).toBe(false);
    expect(maySee(group(["me", "asmi"], "s2"), me, mates)).toBe(false);
  });
});

describe("sharing a piece of writing", () => {
  it("offers the chats first, then friends without a chat, nobody twice", () => {
    const rows = receivers({ chats: [{ id: "c", kind: "CLASS", name: "Grade 8 class", person: "" }, { id: "p", kind: "PAIR", name: "Asmi Rai", person: "asmi" }], classmates: [{ id: "asmi", name: "Asmi Rai" }, { id: "bikash", name: "Bikash Thapa" }] });
    expect(rows.map(({ id, fresh }) => [id, Boolean(fresh)])).toEqual([["c", false], ["p", false], ["bikash", true]]);
    const html = draw(<ReceiverRows rows={rows} sent={["p"]} busy="" onSend={jest.fn()} />);
    expect(actions(html)).toEqual(["Send", "Send"]);
    expect(words(html)).toContain("Asmi Rai Sent");
  });

  it("shows the title with a link, and only a note when it was taken down", () => {
    const room = (writing) => draw(<RoomView act={jest.fn()} chat={{ id: "c", kind: "PAIR", name: "Asmi Rai", people: 2, stopped: "", members: [], canAdd: [], messages: [{ id: "1", text: "Shared a piece of writing", writing, createdAt: "2027-01-01T05:00:00Z", mine: false, name: "Asmi Rai" }] }} />);
    expect(room({ id: "w1", title: "Our river", writer: "Sita Sharma" })).toContain('href="/student/school-wall/w1"');
    expect(words(room({ id: "" }))).toContain("This writing is not here any more.");
  });
});

it("sends the live signal only to signed-in students of the same school", () => {
  const channel = chatChannel("s1");
  expect(isChatChannel(channel)).toBe(true);
  expect(canHearChat(channel, { role: "STUDENT", schoolId: "s1" })).toBe(true);
  for (const user of [undefined, { role: "STUDENT" }, { role: "STUDENT", schoolId: "s2" }, { role: "SCHOOL_ADMIN", schoolId: "s1" }]) expect(canHearChat(channel, user)).toBe(false);
  expect(canHearChat(chatChannel(""), { role: "STUDENT", schoolId: "" })).toBe(false);
});

describe("new messages", () => {
  const last = { sender: "asmi", at: at(5) };
  it("are marked until they are opened, and never one's own", () => {
    expect(isUnread({ last }, me, mates)).toBe(true);
    expect(isUnread({ last, reads: { me: at(6) } }, me, mates)).toBe(false);
    expect(isUnread({ last: { sender: "me", at: at(5) } }, me, mates)).toBe(false);
    expect(isUnread({ last: { sender: "left-school", at: at(5) } }, me, mates)).toBe(false);
  });

  it("ring a phone once, not at every message", () => {
    expect(whoRings({}, ["asmi", "bikash"])).toEqual(["asmi", "bikash"]);
    expect(whoRings({ last, reads: { bikash: at(6) } }, ["asmi", "bikash", "sita"])).toEqual(["asmi", "bikash"]);
  });
});

it("lets words be short, but without a phone number or a link", () => {
  const check = (text) => checkOwnWords(text, { most: 500, least: 1 });
  expect(check("K").value).toBe("K");
  for (const text of ["", "call 9841000000", "see www.example.com", "a".repeat(501)]) expect([text.slice(0, 20), Boolean(check(text).error)]).toEqual([text.slice(0, 20), true]);
});

describe("the screens", () => {
  const chat = (more) => ({
    id: "c1", kind: "GROUP", name: "Science project", people: 3, owner: true, stopped: "", members: [], canAdd: [], more: false,
    messages: [{ id: "1", text: "Hello", createdAt: at(1), mine: false, name: "Asmi Rai" }, { id: "2", text: "Hi Asmi", createdAt: at(2), mine: true, name: "" }], ...more,
  });
  const room = (more) => draw(<RoomView chat={chat(more)} act={jest.fn()}><form><button>Send</button></form></RoomView>);

  it("lists chats with their last words", () => {
    const html = draw(<ChatList open="" chats={[{ id: "a", kind: "CLASS", name: "Grade 8 class", unread: true, last: { text: "Exam is on Sunday", at: at(1), by: "Asmi" } }, { id: "b", kind: "GROUP", name: "Science project", last: null }]} />);
    expect(words(html)).toContain("Asmi: Exam is on Sunday");
    expect(words(html)).toContain("No messages yet");
    expect(html).toContain('href="/student/messages?chat=a"');
    expect(html.match(/aria-label="New"/g)).toHaveLength(1);
  });

  it("opens a chat in the corner without leaving the screen", () => {
    const html = draw(<ChatList open="" onOpen={jest.fn()} chats={[{ id: "b", kind: "GROUP", name: "Science project", last: null }]} />);
    expect(html).not.toContain("href");
    expect(buttonOf(html, "Science project No messages yet")).toBeTruthy();
  });

  it("has every classmate one tap away", () => {
    const html = draw(<Classmates people={[{ id: "asmi", name: "Asmi Rai" }]} busy={false} onPerson={jest.fn()} />);
    expect(actions(html)).toEqual(["AR Asmi Rai"]);
  });

  it("makes a group from the three dots on top, when there are classmates for one", () => {
    const top = (canGroup) => draw(<ListTop search="" onSearch={jest.fn()} canGroup={canGroup} onGroup={jest.fn()} />);
    expect(top(true)).toContain('aria-label="More in Messages"');
    expect(actions(top(false))).toEqual([]);
  });

  it("names the writer in a group, and not between two", () => {
    expect(words(room())).toContain("Asmi Rai Hello");
    expect(words(room({ kind: "PAIR", name: "Asmi Rai" }))).not.toContain("Asmi Rai Hello");
  });

  it("has no writing box for someone stopped or blocked", () => {
    expect(actions(room())).toContain("Send");
    for (const stopped of ["PAUSED", "I_BLOCKED", "BLOCKED", "ALONE"]) expect(actions(room({ stopped, until: at(1) }))).not.toContain("Send");
    expect(buttonOf(room({ kind: "PAIR", stopped: "I_BLOCKED" }), "Unblock")).toBeTruthy();
    // The other one is never told about a block.
    expect(words(room({ kind: "PAIR", name: "Asmi Rai", stopped: "BLOCKED" }))).not.toContain("block");
  });

  it("gives the school what was reported, and three answers", () => {
    const html = draw(<SchoolChatsView busy={false} decide={jest.fn()} data={{ off: false, paused: [{ id: "p", name: "Hari", grade: "Grade 7", until: at(1) }], messages: [{ id: "m", name: "Bikash Thapa", grade: "Grade 8", text: "Unkind words", at: at(2), where: "In the class chat", reason: "It is unkind", before: [{ id: "b", name: "Asmi Rai", text: "Hello" }] }] }} />);
    expect(words(html)).toContain("Asmi Rai: Hello");
    for (const name of ["Delete it", "It is fine", "Stop messages for 7 days", "Allow again"]) expect(buttonOf(html, name)).toBeTruthy();
  });
});

describe("Message on a profile", () => {
  const pupil = (grade, school = "s1") => ({ name: "Asmi Rai", grade, school, status: "ACTIVE" });
  const alone = (grade) => ({ name: "Maya Lama", grade, status: "INDEPENDENT" });

  it("opens only for classmates, and for two near in grade who follow each other", () => {
    expect(whyNotWrite(pupil("Grade 8"), pupil("8"))).toBe("");
    // The school comes with its name on a profile.
    expect(whyNotWrite(pupil("Grade 8"), pupil("Grade 8", { _id: "s1", schoolName: "Green School" }))).toBe("");
    expect(whyNotWrite(alone("Grade 9"), alone("Grade 12"), true)).toBe("");
  });

  it("says why not everywhere else", () => {
    expect(whyNotWrite(alone("Grade 9"), alone("Grade 10"))).toBe("You can write when you and Maya follow each other.");
    for (const [me, them] of [[alone("Grade 8"), alone("Grade 9")], [alone("Grade 12"), alone("Bachelor - 1st year")], [alone("Grade 5"), alone("Grade 5")], [alone("Grade 6"), alone("Grade 5")], [alone("Grade 8"), pupil("Grade 8")], [pupil("Grade 8"), alone("Grade 8")], [pupil("Grade 8"), pupil("Grade 9")], [pupil("Grade 8"), pupil("Grade 8", "s2")], [pupil("Grade 8", null), pupil("Grade 8", null)]]) {
      expect(whyNotWrite(me, them, true)).toMatch(/\w+\.$/);
    }
  });

  it("is there in both cases", () => {
    for (const why of ["", "You can write messages from Grade 6."]) expect(buttonOf(draw(<MessageButton person="a" why={why} />), "Message").disabled).toBe(false);
  });
});
