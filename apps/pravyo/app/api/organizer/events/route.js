import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import Event from "@/models/Event";
import EventSchoolInvitation from "@/models/EventSchoolInvitation";
import ParticipationRequest from "@/models/ParticipationRequest";
import { buildTeamKey } from "@/lib/events/eventCatalog";
import { resolveParticipationFormat } from "@/lib/events/eventParticipationFormat";
import { validateEventCapacity } from "@/lib/events/eventCapacity";
import { resolveOpenToIndependents } from "@/lib/events/independentEntry";
import { validateEventDates } from "@pravyo/core/eventDates";
import { normalizeGradeValue } from "@/lib/academics/schoolGrades";
import { publishEventRealtimeUpdate } from "@/lib/events/eventRealtime";
import { cleanEventTime, cleanPlace } from "@/lib/events/eventWhen";
import { announceSubmission, assertActiveOrganizer } from "@/lib/talent/organizerReviews";
import { canReopenRegistration, getRegistrationCloseReason, getRegistrationWorkflowStatus } from "@pravyo/core/eventWorkflow";
import { assertSelectedSchoolsActive, cleanAudienceTargeting } from "@/lib/schools/schoolAudience";

export const dynamic = "force-dynamic";

const EVENT_TYPES = ["COMPETITION", "SHOWCASE", "AUDITION", "WORKSHOP", "EXHIBITION", "FESTIVAL", "OTHER"];
const idOf = (value) => String(value?._id || value || "");
const clean = (value, max) => String(value || "").replace(/\s+/g, " ").trim().slice(0, max);

// Same list shape the school event list reads (components/events/SchoolOwnedEventsManager.js).
function serializeEvent(event, counts = {}, entries = { students: 0, teams: 0 }) {
  const participationFormat = resolveParticipationFormat(event.participationFormat, event.minTeamSize, event.maxTeamSize);
  const isTeamEvent = participationFormat === "TEAM";
  const storedWorkflowStatus = event.eventWorkflowStatus || "OPEN_FOR_REGISTRATION";
  const registrationStatus = getRegistrationWorkflowStatus(event);
  return {
    _id: idOf(event._id),
    id: idOf(event._id),
    title: event.title,
    description: event.description,
    date: event.date,
    startTime: event.startTime || "",
    endTime: event.endTime || "",
    location: event.location || "",
    registrationDeadline: event.registrationDeadline,
    registrationClosedAt: event.registrationClosedAt,
    registrationClosedReason: event.registrationClosedReason || "",
    registrationStatus,
    registrationCloseReason: getRegistrationCloseReason(event),
    canReopenRegistration: canReopenRegistration(event),
    eventType: event.eventType,
    eventScope: event.eventScope,
    ownerType: event.ownerType,
    status: event.status,
    reviewReason: event.status === "REJECTED" ? event.reviewReason || "" : "",
    visibility: event.visibility,
    lifecycleStatus: event.lifecycleStatus,
    eventWorkflowStatus: ["DRAFT", "OPEN_FOR_REGISTRATION", "REGISTRATION_CLOSED"].includes(storedWorkflowStatus)
      ? registrationStatus
      : storedWorkflowStatus,
    resultsPublished: Boolean(event.resultsPublished),
    participationFormat,
    openToIndependents: Boolean(event.openToIndependents),
    minTeamSize: event.minTeamSize ?? null,
    maxTeamSize: event.maxTeamSize ?? null,
    maxParticipants: event.maxParticipants ?? null,
    maxParticipantsPerSchool: event.maxParticipantsPerSchool ?? null,
    capacity: event.maxParticipants ?? null,
    studentCount: entries.students,
    teamCount: entries.teams,
    enrolled: isTeamEvent ? entries.teams : entries.students,
    eligibleGrades: event.eligibleGrades || [],
    targeting: event.targeting || { reachType: "NATIONWIDE" },
    schoolCounts: counts,
    createdAt: event.createdAt,
  };
}

export const GET = defineRoute({ roles: ["ORGANIZER"], errorMessage: "Failed to load organiser events" }, async ({ session }) => {
  const events = await Event.find({ ownerType: "ORGANIZER", ownerId: session.user.id, eventScope: "PLATFORM" })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();
  const ids = events.map((event) => event._id);
  const [invitations, registrations] = await Promise.all([
    EventSchoolInvitation.find({ event: { $in: ids } }).select("event status").lean(),
    ParticipationRequest.find({ event: { $in: ids }, status: { $in: ["APPROVED", "ENROLLED"] } })
      .select("event school teamName")
      .lean(),
  ]);
  const entries = new Map();
  registrations.forEach((row) => {
    const key = idOf(row.event);
    const current = entries.get(key) || { students: 0, teamKeys: new Set() };
    current.students += 1;
    current.teamKeys.add(buildTeamKey(row));
    entries.set(key, current);
  });
  const entriesFor = (eventId) => {
    const row = entries.get(idOf(eventId));
    return { students: row?.students || 0, teams: row?.teamKeys.size || 0 };
  };
  const counts = new Map();
  invitations.forEach((row) => {
    const key = idOf(row.event);
    const current = counts.get(key) || { total: 0, pending: 0, approved: 0, declined: 0 };
    current.total += 1;
    if (row.status === "PENDING") current.pending += 1;
    if (row.status === "APPROVED") current.approved += 1;
    if (row.status === "DISAPPROVED") current.declined += 1;
    counts.set(key, current);
  });
  return successResponse(200, "Organiser events loaded", {
    events: events.map((event) => serializeEvent(
      event,
      counts.get(idOf(event._id)) || { total: 0, pending: 0, approved: 0, declined: 0 },
      entriesFor(event._id),
    )),
  });
});

export const POST = defineRoute({ roles: ["ORGANIZER"], errorMessage: "Failed to submit organiser event" }, async ({ request, session }) => {
  assertActiveOrganizer(session);
  const body = await request.json().catch(() => ({}));
  const title = clean(body.title, 160);
  const description = clean(body.description, 1200);
  const date = body.date;
  const registrationDeadline = body.registrationDeadline || null;
  const eventType = String(body.eventType || "").toUpperCase();
  const participationFormat = body.participationFormat === "TEAM" ? "TEAM" : "INDIVIDUAL";
  if (!title || !description || !date || !EVENT_TYPES.includes(eventType)) throw new APIError("Complete the event details before submitting", 400, "VALIDATION_ERROR");
  const dateMessage = validateEventDates({ date, registrationDeadline });
  if (dateMessage) throw new APIError(dateMessage, 400, "VALIDATION_ERROR");
  const targeting = cleanAudienceTargeting(body.targeting || {});
  await assertSelectedSchoolsActive(targeting);
  const capacity = validateEventCapacity({ maxParticipants: body.maxParticipants, maxParticipantsPerSchool: body.maxParticipantsPerSchool });
  if (capacity.message) throw new APIError(capacity.message, 400, "VALIDATION_ERROR");
  const minTeamSize = participationFormat === "TEAM" ? Number(body.minTeamSize) || null : null;
  const maxTeamSize = participationFormat === "TEAM" ? Number(body.maxTeamSize) || null : null;
  if (participationFormat === "TEAM" && minTeamSize && maxTeamSize && minTeamSize > maxTeamSize) throw new APIError("Minimum team size cannot exceed maximum team size", 400, "VALIDATION_ERROR");

  const event = await Event.create({
    title,
    description,
    date,
    startTime: cleanEventTime(body.startTime),
    endTime: cleanEventTime(body.endTime),
    location: cleanPlace(body.location),
    registrationDeadline,
    createdBy: session.user.id,
    ownerId: session.user.id,
    ownerType: "ORGANIZER",
    eventOwnershipType: "ORGANIZER_EVENT",
    eventScope: "PLATFORM",
    // Schools see nothing until the Super Admin approves it.
    status: "PENDING",
    submittedAt: new Date(),
    visibility: "INVITED",
    eventType,
    registrationMode: "THROUGH_SCHOOL",
    participationFormat,
    openToIndependents: resolveOpenToIndependents({
      requested: body.openToIndependents === true,
      eventScope: "PLATFORM",
      participationFormat,
    }),
    minTeamSize,
    maxTeamSize,
    maxParticipants: capacity.totalStudentCapacity,
    maxParticipantsPerSchool: capacity.maxStudentsPerSchool,
    eligibleGrades: Array.isArray(body.eligibleGrades) ? body.eligibleGrades.map(normalizeGradeValue).filter(Boolean).slice(0, 20) : [],
    targeting,
    isTalentFocused: true,
    publicHighlightsEnabled: false,
  });

  await announceSubmission({ kind: "EVENT", id: event._id, title: event.title, session, request });
  publishEventRealtimeUpdate("organizer-event-submitted", { event });
  return successResponse(201, "Event sent to Praavyo for approval", { event: serializeEvent(event) });
});
