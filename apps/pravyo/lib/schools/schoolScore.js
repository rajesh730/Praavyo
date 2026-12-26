/**
 * How well a school uses Praavyo, out of 100 (owner, 2026-12-26). It decides
 * the order of the schools on the home page and the Schools page, and tells a
 * school what to do next. Pure: facts in, points out. The rules:
 * - a share, never a number, where size would decide (teachers, students);
 * - a most for everything, so doing more of the same does not pay;
 * - work counts in full while it is new and then fades, half at a time.
 * Never counted: marks, the number of students, notices, visits by anyone else.
 */
export const DAY = 86400000;
const PIECES = 5;
const PIECES_OF_ONE_STUDENT = 2;
const JOINED = 3;
// Not every grade has an exam (Nursery), so results of most students are enough.
const ENOUGH_RESULTS = 0.8;
// One teacher of one is not a whole school at work.
const FEWEST_TEACHERS = 3;
const FADES = { results: [90, 45], writing: [30, 30], events: [60, 45] };
/** Older work than this is worth nothing worth counting. */
export const LOOK_BACK_DAYS = 270;

/** 1 while new, then half as much after every `half` days. */
export function fresh([full, half], at, now) {
  const over = (now - new Date(at)) / DAY - full;
  return over <= 0 ? 1 : 0.5 ** (over / half);
}
const sum = (values) => values.reduce((total, value) => total + value, 0);
const upTo = (share) => Math.min(1, Math.max(0, share));

const PROFILE = [
  ["logo", "Add your logo", "/school/dashboard?tab=showcase"],
  ["cover", "Add a cover photo", "/school/dashboard?tab=showcase"],
  ["about", "Write about your school", "/school/dashboard?tab=showcase"],
  ["map", "Add your school on the map", "/school/dashboard?tab=settings"],
  ["gallery", "Publish a photo album", "/school/dashboard?tab=gallery"],
];
const more = (count, one, many) => `${count} more ${count === 1 ? one : many}`;

function writingShare(pieces, now) {
  const byStudent = new Map();
  for (const { student, at } of pieces) byStudent.set(student, [...(byStudent.get(student) || []), fresh(FADES.writing, at, now)]);
  return sum([...byStudent.values()].flatMap((worth) => worth.sort((a, b) => b - a).slice(0, PIECES_OF_ONE_STUDENT))) / PIECES;
}

/**
 * `facts`: { profile: { logo, cover, about, map, gallery }, teachers, activeTeachers, students,
 * results: [{ at, students }], pieces: [{ student, at }], joined: [{ at }] }.
 * Gives { points, exact, parts: [{ key, label, points, most }], steps: [{ label, href, gain }] },
 * the step that brings most first.
 */
export function scoreSchool(facts, now = new Date()) {
  const { profile, teachers, activeTeachers, students } = facts;
  const done = PROFILE.filter(([key]) => profile[key]).length;
  const active = Math.min(activeTeachers, teachers);
  const results = sum(facts.results.map(({ at, students: count }) => count * fresh(FADES.results, at, now)));
  const writing = writingShare(facts.pieces, now);
  const joined = sum(facts.joined.map(({ at }) => fresh(FADES.events, at, now))) / JOINED;
  const piecesLeft = Math.ceil(PIECES * (1 - upTo(writing)) - 0.01);
  const joinsLeft = Math.ceil(JOINED * (1 - upTo(joined)) - 0.01);

  const rows = [
    { key: "teachers", label: "Teachers", most: 25, share: active / Math.max(teachers, FEWEST_TEACHERS),
      step: teachers > active
        ? [`Ask ${more(teachers - active, "teacher", "teachers")} to use Praavyo`, "/school/dashboard?tab=teachers", teachers / Math.max(teachers, FEWEST_TEACHERS)]
        : ["Add your teachers", "/school/dashboard?tab=teachers", 1] },
    { key: "results", label: "Results", most: 25, share: students ? results / (students * ENOUGH_RESULTS) : 0,
      step: ["Publish your latest results", "/school/exams", 1] },
    { key: "writing", label: "Student writing", most: 20, share: writing,
      step: [`Publish ${more(piecesLeft, "piece", "pieces")} of student writing`, "/school/dashboard?tab=magazine", 1] },
    { key: "events", label: "Events and trainings", most: 15, share: joined,
      step: [`Hold or join ${more(joinsLeft, "event or training", "events or trainings")}`, "/school/dashboard?tab=platform-events", 1] },
    { key: "profile", label: "Public page", most: 15, share: done / PROFILE.length },
  ];
  const parts = rows.map(({ key, label, most, share }) => ({ key, label, most, points: Math.round(upTo(share) * most) }));
  const pointsOf = Object.fromEntries(parts.map(({ key, points }) => [key, points]));
  const steps = [
    ...rows.filter(({ step }) => step).map(({ key, most, step: [label, href, share] }) => ({ label, href, gain: Math.round(share * most) - pointsOf[key] })),
    ...PROFILE.filter(([key]) => !profile[key]).map(([, label, href]) => ({ label, href, gain: 15 / PROFILE.length })),
  ].filter(({ gain }) => gain > 0).sort((a, b) => b.gain - a.gain);
  return {
    points: sum(parts.map(({ points }) => points)),
    exact: sum(rows.map(({ most, share }) => upTo(share) * most)),
    parts,
    steps,
  };
}

/** The school with most points first. With equal points they take turns, a new order each day. */
export function inScoreOrder(schools, now = new Date()) {
  const day = Math.floor(now.getTime() / DAY);
  // FNV-1a: the day stirs every letter of the id, so the order really changes.
  const turn = (id) => [...`${day}${id}`].reduce((hash, letter) => Math.imul(hash ^ letter.charCodeAt(0), 16777619) >>> 0, 2166136261);
  return [...schools].sort((a, b) => b.score.exact - a.score.exact || turn(a.id) - turn(b.id));
}
