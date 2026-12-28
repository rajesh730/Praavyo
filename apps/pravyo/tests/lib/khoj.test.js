/** Praavyo Khoj: students save old words; public at once, removed if bad, three removed posts pause. */
jest.mock("@/lib/infrastructure/db", () => jest.fn());
function mockModel() { return { __esModule: true, default: Object.fromEntries(["findById", "findOne", "find", "create", "countDocuments", "updateOne", "deleteOne", "findOneAndUpdate", "distinct", "aggregate"].map((name) => [name, jest.fn()])) }; }
jest.mock("@/models/KhojCamp", () => mockModel());
jest.mock("@/models/KhojMember", () => mockModel());
jest.mock("@/models/KhojWord", () => mockModel());
jest.mock("@/models/Student", () => mockModel());
jest.mock("@/models/User", () => ({}));
jest.mock("next-auth/react", () => ({ useSession: () => ({ data: null }) }));
jest.mock("@/lib/notifications/adminNotifications", () => ({ notifyAdminsOfKhojWord: jest.fn(), notifyAdminsOfKhojReport: jest.fn() }));
jest.mock("@/lib/notifications/trainingNotifications", () => ({ upsertNotifications: jest.fn(async (rows) => rows) }));

import KhojHero from "@/components/khoj/KhojHero";
import KhojWallCard from "@/components/khoj/KhojWallCard";
import WordCard from "@/components/khoj/WordCard";
import { afterRemoval, checkWord, keyOf, levelOf, nepalMoment, nextLevel, REASONS, RULE } from "@/lib/khoj/khoj";
import { addWord, alertPraavyo, findCertificate, getCertificate, khojFeed, removeWord, reportWord, restoreWord, switchCamp, tellStudents } from "@/lib/khoj/words";
import { notifyAdminsOfKhojWord } from "@/lib/notifications/adminNotifications";
import { upsertNotifications } from "@/lib/notifications/trainingNotifications";
import KhojCamp from "@/models/KhojCamp";
import KhojMember from "@/models/KhojMember";
import KhojWord from "@/models/KhojWord";
import Student from "@/models/Student";
import { draw, linkTo, words } from "../helpers/drawnScreen";

const chain = (value) => { const one = { select: () => one, sort: () => one, skip: () => one, limit: () => one, populate: () => one, lean: async () => value }; return one; };
const NOW = new Date("2027-01-10T14:00:00+05:45").getTime();
const HOUR = 3600000;
const session = { user: { id: "s1", email: "s@x.com" } };
const typed = { word: " ढिकी ", meaning: "A wooden tool for pounding rice", toldBy: "Grandmother", district: "Lamjung" };
beforeEach(() => {
  jest.clearAllMocks();
  KhojCamp.findById.mockReturnValue(chain({ on: true, startedAt: new Date() }));
  KhojMember.findById.mockReturnValue(chain(null));
  Student.findOne.mockReturnValue(chain({ _id: "s1", name: "Sita Rai", firstName: "Sita", grade: "Grade 8" }));
  Student.findById.mockReturnValue(chain({ school: "school1" }));
  KhojWord.countDocuments.mockResolvedValue(1);
});

describe("what may be posted", () => {
  const check = (change) => checkWord({ ...typed, ...change }, ["Lamjung"]);
  it("takes a real word in Nepali or English letters", () => {
    expect(check()).toEqual({ value: { word: "ढिकी", meaning: typed.meaning, toldBy: "Grandmother", district: "Lamjung", key: "ढिकी" } });
    expect(check({ word: "Dhiki!" }).value.key).toBe("dhiki");
    expect(keyOf("  JANTO ")).toBe(keyOf("janto"));
  });
  it.each([
    [{ word: "123" }, "Write the word"], [{ word: "क".repeat(41) }, "too long"], [{ meaning: "a" }, "what it means"],
    [{ toldBy: "Bot" }, "who told"], [{ district: "Paris" }, "district"],
    [{ meaning: "call me 9841234567" }, "Phone"], [{ meaning: "फोन ९८४१२३४५६७" }, "Phone"],
    [{ meaning: "see www.x.com" }, "Links"], [{ meaning: "mail a@b.co" }, "Links"], [{ word: "Muji" }, "respectful"], [{ meaning: "यो मुजी हो" }, "respectful"],
  ])("refuses %j", (change, reason) => expect(check(change).error).toContain(reason));
  it("does not refuse a word that only contains a bad one", () => expect(check({ meaning: "the putina plant, a mint" }).error).toBeUndefined());
});

it("gives levels at 10, 50 and 100 words, without an end", () => {
  expect([0, 9, 10, 49, 50, 100, 900].map((count) => levelOf(count)?.name)).toEqual([undefined, undefined, "Explorer", "Explorer", "Researcher", "Word Keeper", "Word Keeper"]);
  expect(nextLevel(34).words).toBe(50);
  expect(nextLevel(100)).toBeNull();
});

it("pauses 3 hours at the third removed post, a day at every third after, and forgets after 30 days", () => {
  let member = null;
  const pauses = [];
  for (let at = 1; at <= 9; at += 1) {
    const before = member?.pausedUntil?.getTime();
    member = afterRemoval(member, NOW + at);
    pauses.push(member.pausedUntil && member.pausedUntil.getTime() !== before ? (member.pausedUntil - NOW - at) / HOUR : 0);
  }
  expect(pauses).toEqual([0, 0, 3, 0, 0, 24, 0, 0, 24]);
  expect(afterRemoval({ removals: 2, lastRemovedAt: NOW - 31 * 24 * HOUR }, NOW)).toMatchObject({ removals: 1, pausedUntil: null });
  expect(nepalMoment(new Date(NOW + 3 * HOUR), NOW)).toBe("5:00 pm");
  expect(nepalMoment(new Date(NOW + 24 * HOUR), NOW)).toBe("2:00 pm on 11 January");
});

it("saves a word at once and tells Praavyo about it", async () => {
  KhojWord.countDocuments.mockResolvedValue(10);
  const saved = await addWord(session, typed, NOW);
  expect(KhojWord.create).toHaveBeenCalledWith(expect.objectContaining({ _id: "old-words:s1:ढिकी", student: "s1", word: "ढिकी" }));
  expect(saved).toMatchObject({ words: 10, reached: "Explorer" });
  alertPraavyo(saved);
  expect(notifyAdminsOfKhojWord).toHaveBeenCalledWith({ id: "old-words:s1:ढिकी", name: "Sita", grade: "Grade 8", word: "ढिकी", meaning: typed.meaning });
});

it("refuses while closed or paused, the same word twice, and who is no student now", async () => {
  KhojWord.create.mockRejectedValueOnce(Object.assign(new Error("dup"), { code: 11000 }));
  KhojWord.findById.mockReturnValue(chain({ removedAt: null }));
  await expect(addWord(session, typed, NOW)).rejects.toThrow("saved this word already");
  KhojMember.findById.mockReturnValue(chain({ pausedUntil: new Date(NOW + HOUR) }));
  await expect(addWord(session, typed, NOW)).rejects.toThrow("You can post again at 3:00 pm");
  KhojMember.findById.mockReturnValue(chain({ pausedUntil: new Date(NOW - 1) }));
  await expect(addWord(session, typed, NOW)).resolves.toBeTruthy();
  KhojCamp.findById.mockReturnValue(chain({ on: false }));
  await expect(addWord(session, typed, NOW)).rejects.toThrow("closed");
  Student.findOne.mockReturnValue(chain(null));
  await expect(addWord(session, typed, NOW)).rejects.toMatchObject({ status: 403 });
});

it("tells only the student why a word was removed, and until when they are paused", async () => {
  KhojWord.findOneAndUpdate.mockReturnValue(chain({ _id: "w", word: "abc", student: "s1" }));
  KhojMember.findById.mockReturnValue(chain({ removals: 2, lastRemovedAt: new Date(NOW - HOUR) }));
  await removeWord("w", REASONS[0], NOW);
  const [[rows]] = upsertNotifications.mock.calls;
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ recipientStudent: "s1", message: "It is not a real word. You can post again at 5:00 pm. Your other words and points are safe." });
  await expect(removeWord("w", "because", NOW)).rejects.toMatchObject({ status: 400 });
  KhojWord.findOneAndUpdate.mockReturnValue(chain({ _id: "w", student: "s1" }));
  await restoreWord("w");
  expect(KhojMember.updateOne).toHaveBeenLastCalledWith({ _id: "s1", removals: { $gt: 0 } }, { $inc: { removals: -1 }, $set: { pausedUntil: null } });
});

it("rings Praavyo for the first report only", async () => {
  KhojWord.findOneAndUpdate.mockReturnValueOnce(chain({ _id: "w", word: "abc", reports: [] })).mockReturnValueOnce(chain({ _id: "w", word: "abc", reports: ["s9"] }));
  expect(await reportWord(session, "w")).toEqual({ id: "w", word: "abc" });
  expect(await reportWord(session, "w")).toBeNull();
});

it("tells every student once, with the rule, only the first time it starts", async () => {
  KhojCamp.findById.mockReturnValueOnce(chain(null)).mockReturnValueOnce(chain({ startedAt: new Date() }));
  expect(await switchCamp(true)).toBe(true);
  expect(await switchCamp(true)).toBe(false);
  expect(await switchCamp(false)).toBe(false);
  Student.find.mockReturnValue(chain([{ _id: "s1", school: "a" }, { _id: "s2" }]));
  expect(await tellStudents()).toBe(2);
  const [[rows]] = upsertNotifications.mock.calls;
  expect(rows[0].message).toContain(RULE);
  expect(rows[1]).not.toHaveProperty("school");
});

it("gives a certificate only while the words behind it stand", async () => {
  KhojWord.countDocuments.mockResolvedValue(49);
  await expect(getCertificate(session, 50)).rejects.toMatchObject({ status: 409 });
  await expect(getCertificate(session, 10)).rejects.toMatchObject({ status: 409 });
  const code = "KHOJ-0123456789";
  KhojMember.findOne.mockReturnValue(chain({ _id: "s1", certificates: [{ code, words: 50, name: "Sita Rai" }] }));
  expect(await findCertificate(code)).toBeNull();
  KhojWord.countDocuments.mockResolvedValue(50);
  KhojMember.findById.mockReturnValue(chain({ certificates: [{ code, words: 50 }] }));
  expect(await getCertificate(session, 50)).toEqual({ code });
  expect(await findCertificate(code.toLowerCase())).toMatchObject({ name: "Sita Rai", level: "Researcher" });
  expect(await findCertificate("EGT-2026-BE3C57")).toBeNull();
});

it("shows readers a first name, grade and district, nothing more", async () => {
  KhojWord.find.mockReturnValue(chain([{ _id: "w", key: "ढिकी", word: "ढिकी", meaning: "tool", toldBy: "Grandmother", district: "Lamjung", createdAt: new Date(NOW), reports: ["s9"], student: { _id: "s1", name: "Sita Rai", firstName: "Sita", grade: "Grade 8" } }]));
  KhojWord.distinct.mockResolvedValue(["x"]);
  KhojWord.aggregate.mockResolvedValue([{ _id: "ढिकी", count: 5 }]);
  const { list: [row], me } = await khojFeed();
  expect(me).toBeNull();
  expect(Object.keys(row).sort()).toEqual(["at", "district", "grade", "id", "isMine", "knownBy", "meaning", "name", "toldBy", "word"]);
  expect(JSON.stringify({ ...row, id: "" })).not.toContain("Rai");
  const html = draw(<WordCard row={row} />);
  expect(words(html)).toContain("Told by: grandmother");
  expect(words(html)).toContain("5 students saved this word");
});

it("shows how far a student is, and the way in only while it is open", () => {
  expect(words(draw(<KhojHero totals={{ words: 86, students: 12, districts: 4 }} me={{ words: 34, points: 340, level: "Explorer" }} />))).toContain("34 words saved, 340 points, Explorer 16 more words to become Researcher");
  expect(draw(<KhojWallCard camp={null} />)).toBe("");
  expect(draw(<KhojWallCard camp={{ words: 86, latest: "ढिकी" }} student />)).toContain('href="/student/khoj"');
  expect(linkTo(draw(<KhojWallCard camp={{ words: 0, latest: "" }} />), "क ख ज्ञ Praavyo Khoj : save an old word Be the first to save one")).toBe("/khoj");
});
