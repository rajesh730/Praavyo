/** Words and days of an absence note. No database: the screens use it too. */
export const REASONS = { SICK: "I am sick", FAMILY: "Family reason", FESTIVAL: "Festival or ceremony", OTHER: "Something else" };
/** The same reasons, said about the student. */
export const REASON_NAMES = { ...REASONS, SICK: "Sick" };
/** Still counts: waiting or accepted. */
export const LIVE_NOTES = ["PARENT", "TEACHER", "ACCEPTED"];
/** A class teacher can still fill in a forgotten day this many days back. */
export const FILL_BACK = 7;
const BACK = 7;
const AHEAD = 60;
const LONGEST = 30;

const at = (day) => Date.parse(`${day}T00:00:00Z`);
export const addDays = (day, count) => new Date(at(day) + count * 86400000).toISOString().slice(0, 10);
export const daysFrom = (from, to) => Math.round((at(to) - at(from)) / 86400000) + 1;
export const isDay = (day) => /^\d{4}-\d{2}-\d{2}$/.test(day || "") && !Number.isNaN(at(day)) && addDays(day, 0) === day;

/** Saturday is no school day. */
export const isSaturday = (day) => new Date(at(day)).getUTCDay() === 6;

/** An accepted note shows as Leave before the day is marked. */
export function withLeave(marked, notes, from, to) {
  const days = { ...marked };
  for (const note of notes.filter(({ status }) => status === "ACCEPTED")) {
    for (let day = note.from > from ? note.from : from; day <= note.to && day <= to; day = addDays(day, 1)) {
      if (!days[day] && !isSaturday(day)) days[day] = "LEAVE";
    }
  }
  return days;
}

/** What was sent, checked. A note can also explain a day of the last week. */
export function cleanAbsence(body, today) {
  const from = String(body?.from || "");
  const to = String(body?.to || from);
  if (!isDay(from) || !isDay(to)) return { error: "Choose the day" };
  if (to < from) return { error: "The last day is before the first day" };
  if (from < addDays(today, -BACK)) return { error: "That day is too long ago. Talk to your school." };
  if (to > addDays(today, AHEAD)) return { error: "That day is too far away. Send the note later." };
  if (daysFrom(from, to) > LONGEST) return { error: "A note can be for 30 days at most. Talk to your school." };
  if (!Object.hasOwn(REASONS, body.reason)) return { error: "Choose why" };
  const note = String(body.note || "").trim().slice(0, 300);
  if (body.reason === "OTHER" && note.length < 3) return { error: "Write why in a few words" };
  return { value: { from, to, reason: body.reason, note } };
}

/** The three steps every note goes through, for the student's screen. */
export function noteSteps(note) {
  const steps = [{ label: note.sentBy === "PARENT" ? "Your parent sent it" : "You sent it", state: "done" }];
  if (note.sentBy === "STUDENT" && !note.noParent) {
    steps.push(note.status === "PARENT" ? { label: "Your parent says yes", state: "now" }
      : note.status === "PARENT_NO" ? { label: "Your parent said no", state: "no" }
        : { label: "Your parent said yes", state: "done" });
  }
  steps.push(note.status === "ACCEPTED" ? { label: "Your school accepted", state: "done" }
    : note.status === "TEACHER_NO" ? { label: "Your school did not accept", state: "no" }
      : { label: "Your school accepts", state: note.status === "TEACHER" ? "now" : "next" });
  return steps;
}
