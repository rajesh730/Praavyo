/** Star Students: chosen the same way for a student with a school on Praavyo and one without. */
function mockRows(rows) { const q = {}; for (const m of ["select", "populate", "sort"]) q[m] = () => q; q.lean = async () => rows; return q; }
jest.mock("@/models/SchoolMagazineArticle", () => ({ __esModule: true, default: { find: jest.fn(), distinct: jest.fn(async () => []) } }));
jest.mock("@/models/Student", () => ({ __esModule: true, default: { find: jest.fn(), findOneAndUpdate: jest.fn() } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: {} }));
jest.mock("@pravyo/db/platformTracking", () => ({ recordActivity: jest.fn(), actorFrom: jest.fn(() => ({})) }));

import { recordActivity } from "@pravyo/db/platformTracking";
import StudentStarInvite from "@/components/student/StudentStarInvite";
import { StarRow } from "@/components/admin/StarStudentsManager";
import { setHiddenFromStars, starStudentsForAdmin } from "@/lib/admin/starStudents";
import { chooseStars, loadStarStudents, publicStars } from "@/lib/public/starStudents";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import Student from "@/models/Student";
import { draw, linkTo, words } from "../helpers/drawnScreen";

/** Noon in Nepal, so many days after Sunday 20 December 2026, the first week. */
const day = (days) => new Date(Date.UTC(2026, 11, 20 + days, 6, 15));
let count = 0;
const wrote = (studentId, days, patch) => ({ id: `w${(count += 1)}`, studentId, when: day(days), hidden: false, ...patch });
const old = (studentId) => wrote(studentId, -200);
const winner = (pieces, days) => chooseStars(pieces, day(days)).winner?.studentId ?? null;

describe("the writer of the week", () => {
  it("is chosen when the week is over, in Nepal", () => {
    const pieces = [wrote("a", 0)];
    expect(winner(pieces, 6)).toBe(null);
    // Saturday 23:50 and Sunday 00:10 in Nepal.
    expect(chooseStars(pieces, new Date("2026-12-26T18:05:00Z")).winner).toBe(null);
    expect(chooseStars(pieces, new Date("2026-12-26T18:25:00Z")).winner.studentId).toBe("a");
    expect(winner(pieces, 13)).toBe("a");
    expect(winner(pieces, 14)).toBe(null);
  });

  it("counts two pieces at most, so posting many does not help", () => {
    const many = [0, 1, 2, 3, 4].map((at) => wrote("many", at));
    // 20 + 5 for many; 20 + 10 for the one who also wrote the week before.
    expect(winner([...many, wrote("steady", -5), wrote("steady", 3), wrote("steady", 4)], 7)).toBe("steady");
  });

  it("gives points for a first writing, and for writing in another of the last four weeks", () => {
    expect(winner([old("a"), wrote("a", 0), wrote("b", 5)], 7)).toBe("b");
    expect(winner([wrote("a", 0), wrote("b", -20), wrote("b", 5)], 7)).toBe("b");
    // Four weeks ago is too long, so b has 10 against 15.
    expect(winner([wrote("a", 5), wrote("b", -28), wrote("b", 0)], 7)).toBe("a");
  });

  it("waits eight weeks after a win, then may win again", () => {
    const weekly = Array.from({ length: 12 }, (_, week) => wrote("a", week * 7));
    expect(Array.from({ length: 11 }, (_, week) => winner(weekly, (week + 1) * 7))).toEqual(["a", null, null, null, null, null, null, null, null, "a", null]);
  });

  it("on equal points is the one who never won, then the one who published first", () => {
    expect(winner([wrote("late", 3), wrote("early", 1)], 7)).toBe("early");
    const again = [wrote("a", 0), wrote("a", 63), old("b"), wrote("b", 65)];
    expect(winner(again, 7)).toBe("a");
    expect(winner(again, 70)).toBe("b");
  });
});

describe("the others", () => {
  it("are three new writers at most, and no student stands there twice", () => {
    const { winner: best, newWriters, latest } = chooseStars(["a", "b", "c", "d", "e"].flatMap((id, at) => [wrote(id, at), wrote(id, at)]), day(7));
    expect(best.studentId).toBe("a");
    expect(newWriters.map(({ studentId }) => studentId)).toEqual(["e", "d", "c"]);
    expect(latest).toEqual([]);
  });

  it("are the latest writers in a quiet week, each once with their newest piece", () => {
    const { winner: best, newWriters, latest } = chooseStars([wrote("a", -90, { title: "Old" }), wrote("a", -80, { title: "New" }), wrote("b", -85)], day(7));
    expect([best, newWriters]).toEqual([null, []]);
    expect(latest.map(({ studentId, title }) => [studentId, title])).toEqual([["a", "New"], ["b", undefined]]);
  });

  it("never include a hidden student, and hiding an earlier winner does not change whose turn it is", () => {
    const hidden = { hidden: true };
    expect(winner([wrote("a", 0, hidden), wrote("b", 3)], 7)).toBe("b");
    const stars = chooseStars([wrote("a", 0, hidden), wrote("b", 3), wrote("b", 8)], day(14));
    expect(stars.winner.studentId).toBe("b");
    expect(JSON.stringify(stars)).not.toContain('"a"');
  });
});

describe("what is told of a student", () => {
  const school = { _id: "s1", schoolName: "Green Villege" };
  const article = (id, student, patch) => ({
    _id: `p${id}`, title: `Poem ${id}`, authorGrade: "Grade 4", school, publishedAt: day(1), firstSubmittedAt: day(-300),
    authorStudent: { _id: id, name: `Writer ${id}`, status: "ACTIVE", photoUrl: "/photo.jpg", publicProfile: { visibility: "PRIVATE" }, ...student }, ...patch,
  });
  const open = { publicProfile: { visibility: "PUBLIC" } };
  const load = (rows) => { SchoolMagazineArticle.find.mockReturnValue(mockRows(rows)); return loadStarStudents(day(7)); };

  it("shows a photo and a profile only when the profile is public", async () => {
    expect((await load([article("a")])).winner).toMatchObject({ name: "Writer a", schoolName: "Green Villege", photoUrl: "", profileHref: "" });
    expect((await load([article("a", open)])).winner).toMatchObject({ photoUrl: "/photo.jpg", profileHref: "/students/a" });
  });

  it("treats a student without a school the same, and never shows the school they typed", async () => {
    const alone = article("b", { ...open, status: "INDEPENDENT", claimedSchool: { name: "Typed" } }, { school: null, authorSchoolNameSnapshot: "Typed", firstSubmittedAt: day(0), publishedAt: day(1) });
    const { winner: best, newWriters } = await load([article("a"), alone]);
    expect(best).toMatchObject({ studentId: "b", schoolName: "" });
    expect(newWriters.map(({ studentId }) => studentId)).toEqual(["a"]);
  });

  it("does not take old writing for new because it was private for a while", async () => {
    const again = article("b", { ...open, status: "INDEPENDENT" }, { school: null, firstSubmittedAt: day(-60), publishedAt: day(1) });
    expect(await load([again])).toMatchObject({ winner: null, latest: [{ studentId: "b" }] });
  });

  it("leaves out who is blocked, deleted or gone", async () => {
    expect(await load([article("a", { status: "BLOCKED" }), article("b", { isDeleted: true }), article("c", {}, { authorStudent: null })])).toEqual({ winner: null, newWriters: [], latest: [] });
  });

  it("gives a visitor no account id of a private student", async () => {
    SchoolMagazineArticle.find.mockReturnValue(mockRows([article("privateid")]));
    const { winner: best, newWriters, latest } = await publicStars();
    expect([best, ...newWriters, ...latest].filter(Boolean)).toHaveLength(1);
    expect(JSON.stringify([best, newWriters, latest])).not.toMatch(/studentId|hidden|"privateid"/);
  });
});

describe("Super Admin", () => {
  const ID = "64b000000000000000000001";
  const save = (body) => setHiddenFromStars({ body, session: {} });

  it("hides any student and lets them back in, and it is recorded", async () => {
    Student.findOneAndUpdate.mockReturnValue(mockRows({ _id: ID, name: "Sita Rai" }));
    expect(await save({ studentId: ID, hidden: true })).toBe("Sita Rai is hidden from Star Students");
    expect(Student.findOneAndUpdate.mock.calls[0].slice(0, 2)).toEqual([{ _id: ID, isDeleted: { $ne: true } }, { $set: { hiddenFromStars: true } }]);
    await save({ studentId: ID, hidden: false });
    expect(Student.findOneAndUpdate.mock.calls[1][1]).toEqual({ $unset: { hiddenFromStars: 1 } });
    expect(recordActivity.mock.calls.map(([{ action }]) => action)).toEqual(["STAR_HIDDEN", "STAR_SHOWN"]);
    await expect(save({ studentId: "x", hidden: true })).rejects.toMatchObject({ status: 404 });
    await expect(save({ studentId: ID })).rejects.toMatchObject({ status: 404 });
  });

  it("sees who is shown and who is hidden", async () => {
    SchoolMagazineArticle.find.mockReturnValue(mockRows([]));
    Student.find.mockReturnValue(mockRows([{ _id: ID, name: "Sita Rai", grade: "Grade 4", school: { schoolName: "Hill" } }]));
    expect(await starStudentsForAdmin()).toEqual({ shown: [], hidden: [{ id: ID, name: "Sita Rai", grade: "Grade 4", schoolName: "Hill" }] });
    expect(words(draw(<StarRow student={{ name: "Sita Rai", label: "New writer", grade: "Grade 4", schoolName: "Hill", title: "Rain" }} button="Hide" />))).toBe("Sita Rai New writer · Grade 4 · Hill Rain Hide");
  });
});

it("invites each student by the way that works for them", () => {
  const invite = (props) => draw(<StudentStarInvite {...props} />);
  expect(words(invite({ independent: false }))).toContain("Your school chooses what everyone can read.");
  expect(linkTo(invite({ independent: true, profilePublic: false }), "Open my profile")).toBe("/student/journey/manage");
  expect(linkTo(invite({ independent: true, profilePublic: true }), "Write")).toBe("/student/writing");
});
