import mongoose from "mongoose";
import Event from "@/models/Event";
import Training from "@/models/Training";
import User from "@/models/User";
import TalentOpportunity from "@pravyo/db/models/TalentOpportunity";
import TalentDiscoveryRequest from "@pravyo/db/models/TalentDiscoveryRequest";
import StudentTalentProfile from "@pravyo/db/models/StudentTalentProfile";
import "@/models/Student";
import { actorFrom, recordActivity } from "@pravyo/db/platformTracking";
import { isBeforeToday } from "@pravyo/core/eventDates";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { runAfterResponse } from "@/lib/infrastructure/afterResponse";
import { publishEventRealtimeUpdate } from "@/lib/events/eventRealtime";
import { syncEventSchoolInvitations } from "@/lib/events/eventInvitations";
import { notifyAdminsOfOffer, notifyOrganizerOfDecision } from "@/lib/notifications/organizerNotifications";
import { notifyTalentSchoolOfRequest, notifyTalentStudentOfRequest } from "@/lib/notifications/talentDiscoveryNotifications";
import { notifyIndependentsOfOpenEvent } from "@/lib/notifications/openEventNotifications";
import { announceTraining } from "@/lib/notifications/trainingNotifications";
import { notifyTalentOpportunityPublished } from "@/lib/talent/talentOpportunities";
import { isTalentProfileDiscoverable } from "@/lib/talent/talentDiscovery";
import { ORGANIZER_FIELDS } from "@/lib/trainings/trainingHost";

/**
 * The gate every organisation offer passes (owner, 2026-12-22):
 *
 *   organisation submits → PENDING, Super Admin is alerted
 *   Super Admin approves → matching schools are told, and only then
 *   Super Admin rejects  → the organisation is told why and can resend it
 *
 * One list and one decision for all four kinds: events, trainings, talent
 * opportunities, and requests to be introduced to one student.
 */
export const REVIEW_KINDS = ["EVENT", "TRAINING", "OPPORTUNITY", "INTRODUCTION"];
const ACTIVE = ["APPROVED", "SUBSCRIBED"];
const idOf = (value) => String(value?._id || value || "");
const nameOf = (user) => user?.organizationName || user?.name || "Organisation";
const organizerEvents = { eventScope: "PLATFORM", ownerType: "ORGANIZER", status: "PENDING", lifecycleStatus: "ACTIVE" };

/** Only an active organisation account may send something for approval. */
export function assertActiveOrganizer(session) {
  if (!ACTIVE.includes(String(session.user.status || "").toUpperCase())) {
    throw new APIError("Your organisation account is not active yet", 403, "ACCOUNT_NOT_ACTIVE");
  }
}

export async function countPendingReviews() {
  const counts = await Promise.all([
    Event.countDocuments(organizerEvents),
    Training.countDocuments({ ownerType: "ORGANIZER", status: "PENDING" }),
    TalentOpportunity.countDocuments({ status: "PENDING" }),
    TalentDiscoveryRequest.countDocuments({ status: "PENDING_ADMIN" }),
  ]);
  return counts.reduce((sum, count) => sum + count, 0);
}

/** Everything waiting for a decision, longest waiting first. */
export async function listPendingReviews() {
  const [events, trainings, opportunities, requests] = await Promise.all([
    Event.find(organizerEvents).lean(),
    Training.find({ ownerType: "ORGANIZER", status: "PENDING" }).lean(),
    TalentOpportunity.find({ status: "PENDING" }).lean(),
    // The student is not named here: Praavyo reviews what is asked, the
    // school knows who.
    TalentDiscoveryRequest.find({ status: "PENDING_ADMIN" }).populate("student", "grade").populate("school", "schoolName").lean(),
  ]);
  const targetIds = [...events, ...trainings, ...opportunities].flatMap((row) => row.targeting?.selectedSchools || []);
  const [organizers, schools] = await Promise.all([
    User.find({
      _id: { $in: [...events.map((row) => row.ownerId || row.createdBy), ...[...trainings, ...opportunities, ...requests].map((row) => row.organizer)] },
    })
      .select(`${ORGANIZER_FIELDS} organizationType phone email`)
      .lean(),
    targetIds.length ? User.find({ _id: { $in: targetIds } }).select("schoolName").lean() : [],
  ]);
  const organizerBy = new Map(organizers.map((row) => [idOf(row), row]));
  const schoolBy = new Map(schools.map((row) => [idOf(row), row.schoolName || "School"]));

  const base = (kind, row, organizerId) => {
    const organizer = organizerBy.get(idOf(organizerId));
    return {
      kind,
      id: idOf(row),
      title: row.title || row.opportunityTitle || "",
      description: row.description || row.message || "",
      organizer: {
        name: nameOf(organizer),
        type: organizer?.organizationType || "",
        phone: organizer?.phone || "",
        email: organizer?.email || "",
        logoUrl: organizer?.organizationLogoUrl || "",
      },
      targeting: row.targeting ? { ...row.targeting, selectedSchools: (row.targeting.selectedSchools || []).map(idOf) } : null,
      schoolNames: (row.targeting?.selectedSchools || []).map((id) => schoolBy.get(idOf(id)) || "School"),
      registrationDeadline: row.registrationDeadline || null,
      submittedAt: row.submittedAt || row.createdAt,
    };
  };
  return [
    ...events.map((row) => ({
      ...base("EVENT", row, row.ownerId || row.createdBy),
      audience: "STUDENTS",
      grades: row.eligibleGrades || [],
      date: row.date,
      type: row.eventType,
      format: row.participationFormat || "INDIVIDUAL",
      openToIndependents: Boolean(row.openToIndependents),
    })),
    ...trainings.map((row) => ({ ...base("TRAINING", row, row.organizer), audience: row.audience, grades: row.grades || [], duration: row.duration || "" })),
    ...opportunities.map((row) => ({
      ...base("OPPORTUNITY", row, row.organizer),
      audience: "STUDENTS",
      grades: row.eligibleGrades || [],
      date: row.eventDate || null,
      type: row.opportunityType,
      talent: row.talent,
    })),
    ...requests.map((row) => ({
      ...base("INTRODUCTION", row, row.organizer),
      audience: "STUDENTS",
      grades: row.student?.grade ? [row.student.grade] : [],
      talent: row.item,
      schoolNames: row.school?.schoolName ? [row.school.schoolName] : [],
    })),
  ].sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt));
}

/** Record that an organisation sent something, and ring the Super Admin. */
export async function announceSubmission({ kind, id, title, session, request }) {
  const organizerName = nameOf(await User.findById(session.user.id).select(ORGANIZER_FIELDS).lean());
  runAfterResponse(() => notifyAdminsOfOffer({ kind, id, title, organizerName }));
  await recordActivity({
    action: "ORGANIZER_OFFER_SUBMITTED",
    actor: actorFrom(session),
    target: { type: kind, id, name: title },
    summary: `${organizerName} sent “${title}” for approval`,
    req: request,
  });
}

const alreadyDecided = () => new APIError("This was already decided. Refresh the list.", 409, "ALREADY_DECIDED");
const deadlinePassed = (row, now) => row.registrationDeadline && new Date(row.registrationDeadline) < now;

/** What approving would send out must still be joinable. */
function assertStillOpen(kind, row, now) {
  const past =
    (kind === "EVENT" && isBeforeToday(row.date)) ||
    (kind === "OPPORTUNITY" && row.eventDate && new Date(row.eventDate) < now) ||
    (kind !== "EVENT" && deadlinePassed(row, now)) ||
    (kind === "EVENT" && row.registrationDeadline && isBeforeToday(row.registrationDeadline));
  if (past) {
    throw new APIError("Its date or registration deadline has passed. Reject it so the organisation can choose new dates.", 409, "DATES_PASSED");
  }
}

/** Decide one offer. The status moves once, so two admins cannot both decide. */
export async function decideReview({ kind, id, decision, reason = "", session, request = null }) {
  const approve = decision === "APPROVE";
  const why = String(reason || "").replace(/\s+/g, " ").trim().slice(0, 500);
  if (!REVIEW_KINDS.includes(kind) || !mongoose.isValidObjectId(id) || !["APPROVE", "REJECT"].includes(decision)) {
    throw new APIError("Choose what to approve or reject", 400, "VALIDATION_ERROR");
  }
  if (!approve && why.length < 3) throw new APIError("Tell the organisation why, so it can correct it.", 400, "REASON_REQUIRED");

  const Model = { EVENT: Event, TRAINING: Training, OPPORTUNITY: TalentOpportunity, INTRODUCTION: TalentDiscoveryRequest }[kind];
  const pending = {
    _id: id,
    ...(kind === "EVENT" ? organizerEvents : kind === "INTRODUCTION" ? { status: "PENDING_ADMIN" } : { status: "PENDING" }),
    ...(kind === "TRAINING" ? { ownerType: "ORGANIZER" } : {}),
  };
  const row = await Model.findOne(pending).lean();
  if (!row) throw alreadyDecided();
  const organizerId = kind === "EVENT" ? row.ownerId || row.createdBy : row.organizer;
  const now = new Date();
  const change = { reviewReason: approve ? "" : why, reviewedAt: now, reviewedBy: session.user.id };

  if (!approve) change.status = "REJECTED";
  else {
    assertStillOpen(kind, row, now);
    if (!(await User.exists({ _id: organizerId, role: "ORGANIZER", status: { $in: ACTIVE } }))) {
      throw new APIError("This organisation's account is not active. Activate it first.", 409, "ORGANIZER_INACTIVE");
    }
    // Anyone may see it, like Praavyo's own events: on the organisation's profile and in Events.
    // Joining still goes through a school that said yes.
    if (kind === "EVENT") Object.assign(change, { status: "APPROVED", visibility: "PUBLIC" });
    else if (kind === "INTRODUCTION") Object.assign(change, await introductionRoute(row));
    else Object.assign(change, { status: "PUBLISHED", publishedAt: now });
  }

  // The version read above is the one approved: if the organisation changed it
  // meanwhile, the Super Admin must look again.
  const saved = await Model.findOneAndUpdate({ ...pending, updatedAt: row.updatedAt }, { $set: change }, { new: true, runValidators: true });
  if (!saved) throw new APIError("This changed while you were looking at it. Refresh and check it again.", 409, "CHANGED");

  const title = row.title || row.opportunityTitle;
  if (approve) await tellAudience(kind, saved, session);
  runAfterResponse(() => notifyOrganizerOfDecision({ kind, id, title, organizerId, approved: approve, reason: why }));
  await recordActivity({
    action: approve ? "ORGANIZER_OFFER_APPROVED" : "ORGANIZER_OFFER_REJECTED",
    actor: actorFrom(session),
    target: { type: kind, id, name: title },
    summary: approve ? `Approved “${title}”` : `Rejected “${title}”: ${why}`,
    req: request,
  });
  return saved;
}

/** Where an approved introduction goes next: the school, or the student when the school already agreed. */
async function introductionRoute(row) {
  const profile = await StudentTalentProfile.findById(row.profile)
    .populate({ path: "student", select: "school status isDeleted", populate: { path: "school", select: "schoolName status" } })
    .lean();
  const student = profile?.student;
  if (!student || student.isDeleted || !isTalentProfileDiscoverable(profile, student)) {
    throw new APIError("This student is no longer open to opportunities. Reject the request.", 409, "NOT_AVAILABLE");
  }
  const atSchool = Boolean(idOf(student.school) && student.status === "ACTIVE");
  const waitForSchool = atSchool && profile.schoolApproval?.status !== "APPROVED";
  return {
    school: idOf(student.school) || null,
    status: waitForSchool ? "PENDING_SCHOOL" : "PENDING_STUDENT",
    schoolDecision: waitForSchool ? "PENDING" : "APPROVED",
  };
}

async function tellAudience(kind, row, session) {
  if (kind === "EVENT") {
    // Creates each school's invitation and rings it.
    await syncEventSchoolInvitations(row, { createdBy: session.user.id });
    publishEventRealtimeUpdate("event-status-updated", { event: row });
    runAfterResponse(() => notifyIndependentsOfOpenEvent(row));
    return;
  }
  if (kind === "INTRODUCTION") {
    runAfterResponse(() =>
      Promise.all([
        ...(row.school ? [notifyTalentSchoolOfRequest(row)] : []),
        ...(row.status === "PENDING_STUDENT" && row.school ? [notifyTalentStudentOfRequest(row)] : []),
      ])
    );
    return;
  }
  await row.populate("organizer", ORGANIZER_FIELDS);
  runAfterResponse(() => (kind === "TRAINING" ? announceTraining(row) : notifyTalentOpportunityPublished(row)));
}
