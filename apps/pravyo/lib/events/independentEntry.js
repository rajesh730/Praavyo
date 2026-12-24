import Student from "@/models/Student";
import ParticipationRequest from "@/models/ParticipationRequest";
import { gradeListContains } from "@/lib/academics/schoolGrades";
import { isTeamEventLike } from "@/lib/events/eventParticipationFormat";
import { parentPhoneOf } from "@/lib/students/independentStudents";
import { removeStudentsFromCompetition, syncApprovedRequestsToRoundOne } from "@/lib/events/competitionFlow";
import { ACTIVE_PARTICIPATION_REQUEST_STATUSES } from "@/lib/events/participationPresentation";
import { INDEPENDENT_STUDENT_LABEL, needsGradeConfirmation } from "@pravyo/core/independentStudents";

/**
 * Events for students who have no school on Praavyo yet.
 * Design: docs/product/independent-student-accounts.md
 *
 * They use the same entries, rounds, results and certificates as everyone. An
 * entry whose `school` is null is an independent student's entry.
 */

const idOf = (value) => String(value?._id || value || "");
const upper = (value) => String(value || "").toUpperCase();

/** What to store for the option: only an individual platform event can be opened. */
export function resolveOpenToIndependents({ requested, current = false, eventScope, participationFormat }) {
  if (upper(eventScope) !== "PLATFORM" || upper(participationFormat) === "TEAM") return false;
  return requested === undefined ? Boolean(current) : requested === true;
}

/** May an independent student find and join this event? */
export function isOpenToIndependents(event) {
  return (
    event?.openToIndependents === true &&
    upper(event.eventScope) === "PLATFORM" &&
    upper(event.status) === "APPROVED" &&
    upper(event.lifecycleStatus || "ACTIVE") === "ACTIVE" &&
    !isTeamEventLike(event)
  );
}

/** What the student must do in Settings or on Home before joining any event. */
export function entryRequirement(student) {
  if (!student?.recoveryEmail || !student?.recoveryEmailVerifiedAt) {
    return { code: "EMAIL_NOT_CONFIRMED", message: "Confirm your email in Settings first, then join the event." };
  }
  if (!parentPhoneOf(student)) {
    return { code: "PARENT_PHONE_MISSING", message: "Add your parent's phone number in Settings first, then join the event." };
  }
  if (needsGradeConfirmation(student)) {
    return { code: "GRADE_NOT_CONFIRMED", message: "Confirm your grade for this school year on Home first, then join the event." };
  }
  return null;
}

const refuse = (status, message, code) => ({ status, message, code });
const activeEntries = (eventId) =>
  ParticipationRequest.countDocuments({ event: eventId, status: { $in: ACTIVE_PARTICIPATION_REQUEST_STATUSES } });

/**
 * Enter an independent student. The caller holds the event's capacity lock and
 * has already checked that registration is open.
 */
export async function joinAsIndependent({ event, student }) {
  if (!isOpenToIndependents(event)) return refuse(403, "This event is not open to students without a school.");
  const missing = entryRequirement(student);
  if (missing) return refuse(403, missing.message, missing.code);
  if (event.eligibleGrades?.length && !gradeListContains(event.eligibleGrades, student.grade)) {
    return refuse(403, `This event is for ${event.eligibleGrades.join(", ")}.`);
  }

  const entry = { student: student._id, event: event._id, school: null };
  const existing = await ParticipationRequest.findOne(entry);
  if (existing && ACTIVE_PARTICIPATION_REQUEST_STATUSES.includes(existing.status)) {
    return { status: 200, message: "You are already enrolled in this event.", data: { status: existing.status } };
  }
  // No school vouches for them, so the organiser's decision to remove stands.
  if (existing?.status === "REJECTED") return refuse(403, "The organiser removed you from this event.");

  const full = `This event has reached its limit of ${event.maxParticipants} students.`;
  if (event.maxParticipants && (await activeEntries(event._id)) >= event.maxParticipants) return refuse(400, full);

  const now = new Date();
  const joined = { status: "APPROVED", requestedAt: now, approvedAt: now, enrollmentConfirmedAt: now, studentNotifiedAt: now };
  const saved = existing
    ? await Object.assign(existing, joined).save()
    : await ParticipationRequest.create({ ...entry, ...joined });

  // Counted again after saving, in case the lock expired under a slow request.
  if (event.maxParticipants && (await activeEntries(event._id)) > event.maxParticipants) {
    await ParticipationRequest.updateOne({ _id: saved._id }, { $set: { status: "WITHDRAWN" } });
    return refuse(400, full);
  }
  await syncApprovedRequestsToRoundOne({ eventId: event._id, createdBy: event.createdBy });
  return { status: 200, message: "You are enrolled in this event.", data: { status: "APPROVED" }, changed: true };
}

export async function withdrawIndependent({ event, student }) {
  const entry = await ParticipationRequest.findOneAndUpdate(
    { student: student._id, event: event._id, school: null, status: { $in: ACTIVE_PARTICIPATION_REQUEST_STATUSES } },
    { $set: { status: "WITHDRAWN", studentNotifiedAt: new Date() } }
  );
  if (!entry) return refuse(404, "No active request found to withdraw");
  await removeStudentsFromCompetition({ eventId: event._id, studentIds: [student._id] });
  return { status: 200, message: "You have left this event.", data: { status: "WITHDRAWN" }, changed: true };
}

/**
 * Of these students, the ones already in the event through an entry they made
 * alone. A school may have connected them since: they stay entered once, and
 * the entry stays theirs.
 */
export async function studentsEnteredAlone(eventId, studentIds) {
  const ids = await ParticipationRequest.find({
    event: eventId,
    school: null,
    student: { $in: studentIds },
    status: { $in: ACTIVE_PARTICIPATION_REQUEST_STATUSES },
  }).distinct("student");
  return new Set(ids.map(String));
}

/**
 * The entries one viewer may see, for rows shaped { school, student }.
 *
 * Anyone can open an independent account, so it sees only its own rows, never
 * other children's names. An independent student's row carries just what the
 * organiser needs: name and grade (withParentPhones adds the number). Other students do not get the name.
 */
export function visibleEntries(rows = [], { canManage = false, viewerStudent = null } = {}) {
  const own = idOf(viewerStudent);
  const isOwn = (row) => Boolean(own) && idOf(row.student) === own;
  const allowed = !canManage && viewerStudent && !viewerStudent.school ? rows.filter(isOwn) : rows;
  return allowed.map((row) => {
    if (row.school || row.isTeamEntry || !row.student?._id) return row;
    const { _id, name, grade } = row.student;
    return { ...row, student: canManage || isOwn(row) ? { _id, name, grade } : { _id, name: INDEPENDENT_STUDENT_LABEL } };
  });
}

/**
 * For whoever runs the event only: the parent's phone beside each student
 * without a school. No school answers for them, so the organiser calls home.
 */
export async function withParentPhones(rows = []) {
  const alone = (row) => !row.school && !row.isTeamEntry && row.student?._id;
  const ids = rows.filter(alone).map((row) => row.student._id);
  if (!ids.length) return rows;
  const students = await Student.find({ _id: { $in: ids }, status: "INDEPENDENT" }).select("parentContactNumber").lean();
  const phones = new Map(students.map((student) => [String(student._id), parentPhoneOf(student)]));
  return rows.map((row) => {
    const parentPhone = alone(row) && phones.get(String(row.student._id));
    return parentPhone ? { ...row, student: { ...row.student, parentPhone } } : row;
  });
}
