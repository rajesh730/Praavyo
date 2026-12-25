import { gradeListContains, normalizeGradeValue } from "@/lib/academics/schoolGrades";
import { ACTIVE_PARTICIPATION_REQUEST_STATUSES } from "@/lib/events/participationPresentation";

/** The results are out, or the event was put away: from here it is only read. */
export function isEventOver(event) {
  return Boolean(event.resultsPublished) || ["COMPLETED", "ARCHIVED"].includes(String(event.lifecycleStatus || "ACTIVE").toUpperCase());
}

/** Praavyo or the organisation runs its own event; a school and its teachers run theirs. */
export function runsEvent(event, role) {
  return event.eventScope === "PLATFORM" ? ["SUPER_ADMIN", "ORGANIZER"].includes(role) : Boolean(role) && role !== "STUDENT";
}

/** Who may still edit or archive an event on its own page. */
export function canChangeEvent(event, role) {
  return runsEvent(event, role) && !isEventOver(event);
}

/**
 * The students a school can pick for an event: those who already joined come
 * first, and nobody moves while the school is ticking.
 * `show`: "all", "REGISTERED" (joined) or "UNREGISTERED" (not joined).
 */
export function studentsToPick({ event, students, requests = [], search = "", grade = "all", section = "all", show = "all" }) {
  const joined = new Set(
    requests
      .filter((request) => request.student?._id && ACTIVE_PARTICIPATION_REQUEST_STATUSES.includes(String(request.status || "").toUpperCase()))
      .map((request) => String(request.student._id)),
  );
  const term = search.trim().toLowerCase();
  const found = students.filter((student) => {
    const own = student.grade && (student.grade.name || student.grade._id || student.grade);
    if (event.eligibleGrades?.length && !gradeListContains(event.eligibleGrades, own)) return false;
    if (grade !== "all" && normalizeGradeValue(own) !== normalizeGradeValue(grade)) return false;
    if (grade !== "all" && section !== "all" && student.section !== section) return false;
    if (show !== "all" && joined.has(String(student._id)) !== (show === "REGISTERED")) return false;
    return student.name.toLowerCase().includes(term);
  });
  return [...found.filter(({ _id }) => joined.has(String(_id))), ...found.filter(({ _id }) => !joined.has(String(_id)))];
}
