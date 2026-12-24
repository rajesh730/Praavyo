import ParticipationRequest from "@/models/ParticipationRequest";
import { gradeListContains } from "@/lib/academics/schoolGrades";
import { capacityViolation, normalizeParticipationFormat } from "@/lib/events/eventParticipation";
import { removeStudentsFromCompetition, syncApprovedRequestsToRoundOne } from "@/lib/events/competitionFlow";
import { studentsEnteredAlone } from "@/lib/events/independentEntry";
import {
  ACTIVE_PARTICIPATION_REQUEST_STATUSES,
  applySchoolParticipationProjection,
} from "@/lib/events/participationPresentation";

/**
 * One student of a school goes straight onto the list of an event, entered by
 * themselves or by a parent. The school does not approve it; it can take the
 * student off again, and then only the school can put them back
 * (owner, 2026-12-23).
 */

const idOf = (value) => String(value?._id || value || "");
const refuse = (status, message, code) => ({ status, message, code });
const IN = { $in: ACTIVE_PARTICIPATION_REQUEST_STATUSES };

async function saveSchoolList(event, schoolId) {
  const rows = await ParticipationRequest.find({ event: event._id, school: schoolId, status: IN }).select(
    "status contactPerson contactPhone teamName captainStudent notes student requestedAt approvedAt enrollmentConfirmedAt"
  );
  applySchoolParticipationProjection(event, schoolId, rows);
  await event.save();
}

async function limitProblem(event, schoolId, extra) {
  const [schoolActive, globalActive] = await Promise.all([
    event.maxParticipantsPerSchool
      ? ParticipationRequest.countDocuments({ event: event._id, school: schoolId, status: IN })
      : 0,
    event.maxParticipants ? ParticipationRequest.countDocuments({ event: event._id, status: IN }) : 0,
  ]);
  return capacityViolation({
    schoolActive: schoolActive + extra,
    globalActive: globalActive + extra,
    maxPerSchool: event.maxParticipantsPerSchool,
    maxTotal: event.maxParticipants,
  });
}

/**
 * The caller holds the event's capacity lock, and has checked that joining is
 * open and that this person may enter the student. `joined` in the answer is
 * true only when the student was not on the list before.
 */
export async function enterSchoolStudent({ event, student, schoolId, contact = {}, createdBy }) {
  if (normalizeParticipationFormat(event) === "TEAM") {
    return refuse(400, "This is a team event. The school makes the teams.");
  }
  if (event.eligibleGrades?.length && !gradeListContains(event.eligibleGrades, student.grade)) {
    return refuse(403, `This event is for ${event.eligibleGrades.join(", ")}.`);
  }
  const already = (status) => ({ status: 200, message: "Already on the list.", data: { status }, joined: false });
  if ((await studentsEnteredAlone(event._id, [student._id])).size) return already("APPROVED");

  const entry = { student: student._id, event: event._id, school: schoolId };
  const existing = await ParticipationRequest.findOne(entry);
  // A PENDING row is from before parents entered directly: finish it now.
  if (["APPROVED", "ENROLLED"].includes(existing?.status)) return already(existing.status);
  if (existing?.status === "REJECTED") {
    return refuse(403, "The school took this student off the list. Please talk to the school.", "REMOVED_BY_SCHOOL");
  }
  if (existing?.status !== "PENDING") {
    const full = await limitProblem(event, schoolId, 1);
    if (full) return refuse(400, full);
  }

  const now = new Date();
  const joined = {
    status: "APPROVED",
    requestedAt: now,
    approvedAt: now,
    approvedBy: null,
    enrollmentConfirmedAt: now,
    studentNotifiedAt: now,
    contactPerson: contact.contactPerson || undefined,
    contactPhone: contact.contactPhone || undefined,
  };
  const saved = existing
    ? await Object.assign(existing, joined).save()
    : await ParticipationRequest.create({ ...entry, ...joined });

  // Counted again after saving, in case the lock expired under a slow request.
  const overFull = await limitProblem(event, schoolId, 0);
  if (overFull) {
    await ParticipationRequest.updateOne({ _id: saved._id }, { $set: { status: "WITHDRAWN" } });
    return refuse(400, overFull);
  }

  await saveSchoolList(event, schoolId);
  await syncApprovedRequestsToRoundOne({ eventId: event._id, createdBy: createdBy || event.createdBy });
  return { status: 200, message: "On the list.", data: { status: "APPROVED" }, joined: true };
}

/** The student or a parent takes the student off again; they may come back. */
export async function leaveSchoolEntry({ event, student, schoolId }) {
  const row = await ParticipationRequest.findOneAndUpdate(
    { student: student._id, event: event._id, school: schoolId, status: IN },
    { $set: { status: "WITHDRAWN", studentNotifiedAt: new Date() } }
  );
  if (!row) return refuse(404, "This student is not on the list.");
  await saveSchoolList(event, schoolId);
  await removeStudentsFromCompetition({ eventId: event._id, studentIds: [idOf(student)] });
  return { status: 200, message: "Taken off the list.", data: { status: "WITHDRAWN" } };
}

/** The school took these students off. Remembered, so nobody else re-enters them. */
export function removeFromSchoolList({ eventId, schoolId, studentIds, reason = "Taken off the list by the school" }) {
  return ParticipationRequest.updateMany(
    { event: eventId, school: schoolId, student: { $in: studentIds }, status: IN },
    { $set: { status: "REJECTED", rejectedAt: new Date(), rejectionReason: reason, approvedAt: null, enrollmentConfirmedAt: null } }
  );
}
