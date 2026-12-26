/** The points that order the schools. */
import { DAY, fresh, inScoreOrder, scoreSchool } from "@/lib/schools/schoolScore";

const now = new Date("2026-12-26T06:00:00Z");
const ago = (days) => new Date(now - days * DAY);
const times = (count, make) => Array.from({ length: count }, (_, at) => make(at));
const full = {
  profile: { logo: true, cover: true, about: true, map: true, gallery: true }, teachers: 10, activeTeachers: 10, students: 100,
  results: [{ at: ago(5), students: 100 }], pieces: times(5, (at) => ({ student: `a${at}`, at: ago(3) })), joined: times(3, () => ({ at: ago(10) })),
};
const none = { profile: {}, teachers: 0, activeTeachers: 0, students: 0, results: [], pieces: [], joined: [] };
const points = (patch) => scoreSchool({ ...full, ...patch }, now).points;
const part = (key, patch) => scoreSchool({ ...full, ...patch }, now).parts.find((row) => row.key === key).points;

it("goes from 0 to 100, and a full school has nothing left to do", () => {
  expect(scoreSchool(full, now)).toMatchObject({ points: 100, steps: [] });
  expect(points(none)).toBe(0);
});

it("is fair to a small school: a share counts, not a number", () => {
  expect(part("teachers", { teachers: 10, activeTeachers: 10 })).toBeGreaterThan(part("teachers", { teachers: 100, activeTeachers: 20 }));
  expect(part("results", { students: 1000 })).toBeLessThan(part("results", { students: 100 }));
  // but one teacher alone is not a full school
  expect(part("teachers", { teachers: 1, activeTeachers: 1 })).toBe(8);
});

it("gives nothing for more of the same", () => {
  expect(points({ pieces: times(50, (at) => ({ student: `a${at}`, at: ago(1) })), joined: times(20, () => ({ at: ago(1) })) })).toBe(100);
  expect(part("writing", { pieces: times(50, () => ({ student: "a1", at: ago(1) })) })).toBe(8);
});

it("lets old work fade, half at a time", () => {
  expect([fresh([30, 30], ago(30), now), fresh([30, 30], ago(60), now), fresh([30, 30], ago(90), now)]).toEqual([1, 0.5, 0.25]);
  expect(part("results", { results: [{ at: ago(135), students: 80 }] })).toBe(13);
});

it("says what to do next, the best first, and keeps its promise", () => {
  const facts = { ...full, activeTeachers: 9, pieces: full.pieces.slice(0, 2), profile: { ...full.profile, map: false } };
  const { points: before, steps } = scoreSchool(facts, now);
  expect(steps.map(({ label, gain }) => [label, gain])).toEqual([["Publish 3 more pieces of student writing", 12], ["Add your school on the map", 3], ["Ask 1 more teacher to use Praavyo", 2]]);
  expect(scoreSchool({ ...facts, pieces: full.pieces }, now).points).toBe(before + 12);
  expect(scoreSchool(none, now).steps[0].gain).toBe(25);
});

it("puts the school with most points first, and lets equal schools take turns", () => {
  const school = (id, exact) => ({ id, score: { exact } });
  expect(inScoreOrder([school("a", 10), school("b", 70), school("c", 40)], now).map(({ id }) => id)).toEqual(["b", "c", "a"]);
  const equal = times(4, (at) => school(`s${at}`, 0));
  const first = new Set(times(30, (day) => inScoreOrder(equal, new Date(now.getTime() + day * DAY))[0].id));
  expect(first.size).toBeGreaterThan(2);
});
