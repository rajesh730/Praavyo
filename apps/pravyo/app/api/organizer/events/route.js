import mongoose from "mongoose";
import { defineRoute } from "@/lib/routeHandler";
import { successResponse, APIError } from "@/lib/apiResponse";
import { runAfterResponse } from "@/lib/afterResponse";
import Event from "@/models/Event";
import EventSchoolInvitation from "@/models/EventSchoolInvitation";
import User from "@/models/User";
import { sendAccountPush } from "@pravyo/core/webPush";
import { validateEventCapacity } from "@/lib/eventCapacity";
import { validateEventDates } from "@/lib/eventDates";
import { normalizeGradeValue } from "@/lib/schoolGrades";
import { publishEventRealtimeUpdate } from "@/lib/eventRealtime";
import { canReopenRegistration, getRegistrationCloseReason, getRegistrationWorkflowStatus } from "@/lib/eventWorkflow";

export const dynamic = "force-dynamic";

const REACH_TYPES = ["NATIONWIDE", "PROVINCE", "DISTRICT", "MUNICIPALITY", "SELECTED_SCHOOLS"];
const EVENT_TYPES = ["COMPETITION", "SHOWCASE", "AUDITION", "WORKSHOP", "EXHIBITION", "FESTIVAL", "OTHER"];
const idOf = (value) => String(value?._id || value || "");
const clean = (value, max) => String(value || "").replace(/\s+/g, " ").trim().slice(0, max);

function validateTargeting(targeting) {
  const reachType = String(targeting?.reachType || "NATIONWIDE").toUpperCase();
  if (!REACH_TYPES.includes(reachType)) throw new APIError("Choose a valid audience area", 400, "VALIDATION_ERROR");
  if (reachType === "PROVINCE" && !clean(targeting.province, 120)) throw new APIError("Choose a province", 400, "VALIDATION_ERROR");
  if (reachType === "DISTRICT" && !clean(targeting.district, 120)) throw new APIError("Choose a district", 400, "VALIDATION_ERROR");
  if (reachType === "MUNICIPALITY" && !clean(targeting.municipality, 120)) throw new APIError("Choose a municipality", 400, "VALIDATION_ERROR");
  if (reachType === "SELECTED_SCHOOLS" && (!Array.isArray(targeting.selectedSchools) || targeting.selectedSchools.length === 0)) {
    throw new APIError("Select at least one school", 400, "VALIDATION_ERROR");
  }
  if (reachType === "SELECTED_SCHOOLS" && targeting.selectedSchools.some((id) => !mongoose.Types.ObjectId.isValid(idOf(id)))) {
    throw new APIError("One or more selected schools are invalid", 400, "VALIDATION_ERROR");
  }
  return {
    reachType,
    province: reachType === "PROVINCE" ? clean(targeting.province, 120) : "",
    district: reachType === "DISTRICT" ? clean(targeting.district, 120) : "",
    municipality: reachType === "MUNICIPALITY" ? clean(targeting.municipality, 120) : "",
    selectedSchools: reachType === "SELECTED_SCHOOLS"
      ? [...new Set(targeting.selectedSchools.map(idOf).filter((id) => mongoose.Types.ObjectId.isValid(id)))].slice(0, 100)
      : [],
  };
}

function serializeEvent(event, counts = {}) {
  return {
    id: idOf(event._id),
    title: event.title,
    description: event.description,
    date: event.date,
    registrationDeadline: event.registrationDeadline,
    registrationClosedAt: event.registrationClosedAt,
    registrationClosedReason: event.registrationClosedReason || "",
    registrationStatus: getRegistrationWorkflowStatus(event),
    registrationCloseReason: getRegistrationCloseReason(event),
    canReopenRegistration: canReopenRegistration(event),
    eventType: event.eventType,
    status: event.status,
    visibility: event.visibility,
    lifecycleStatus: event.lifecycleStatus,
    eventWorkflowStatus: event.eventWorkflowStatus,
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
  const invitations = await EventSchoolInvitation.find({ event: { $in: ids } }).select("event status").lean();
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
  return successResponse(200, "Organiser events loaded", { events: events.map((event) => serializeEvent(event, counts.get(idOf(event._id)) || { total: 0, pending: 0, approved: 0, declined: 0 })) });
});

export const POST = defineRoute({ roles: ["ORGANIZER"], errorMessage: "Failed to submit organiser event" }, async ({ request, session }) => {
  if (!["APPROVED", "SUBSCRIBED"].includes(String(session.user.status || "").toUpperCase())) {
    throw new APIError("Your organiser account is not active yet", 403, "ACCOUNT_NOT_ACTIVE");
  }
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
  const targeting = validateTargeting(body.targeting || {});
  if (targeting.reachType === "SELECTED_SCHOOLS") {
    const schoolCount = await User.countDocuments({ _id: { $in: targeting.selectedSchools }, role: "SCHOOL_ADMIN", status: { $in: ["APPROVED", "SUBSCRIBED"] } });
    if (schoolCount !== targeting.selectedSchools.length) throw new APIError("One or more selected schools are unavailable", 400, "VALIDATION_ERROR");
  }
  const capacity = validateEventCapacity({ maxParticipants: body.maxParticipants, maxParticipantsPerSchool: body.maxParticipantsPerSchool });
  if (capacity.message) throw new APIError(capacity.message, 400, "VALIDATION_ERROR");
  const minTeamSize = participationFormat === "TEAM" ? Number(body.minTeamSize) || null : null;
  const maxTeamSize = participationFormat === "TEAM" ? Number(body.maxTeamSize) || null : null;
  if (participationFormat === "TEAM" && minTeamSize && maxTeamSize && minTeamSize > maxTeamSize) throw new APIError("Minimum team size cannot exceed maximum team size", 400, "VALIDATION_ERROR");

  const event = await Event.create({
    title,
    description,
    date,
    registrationDeadline,
    createdBy: session.user.id,
    ownerId: session.user.id,
    ownerType: "ORGANIZER",
    eventOwnershipType: "ORGANIZER_EVENT",
    eventScope: "PLATFORM",
    status: "PENDING",
    visibility: "INVITED",
    eventType,
    registrationMode: "THROUGH_SCHOOL",
    participationFormat,
    minTeamSize,
    maxTeamSize,
    maxParticipants: capacity.totalStudentCapacity,
    maxParticipantsPerSchool: capacity.maxStudentsPerSchool,
    eligibleGrades: Array.isArray(body.eligibleGrades) ? body.eligibleGrades.map(normalizeGradeValue).filter(Boolean).slice(0, 20) : [],
    targeting,
    isTalentFocused: true,
    publicHighlightsEnabled: false,
  });

  runAfterResponse(() => sendAccountPush(
    { role: "SUPER_ADMIN" },
    {
      notificationId: `organizer-event-submitted-${idOf(event._id)}`,
      title: "New organiser event needs review",
      body: `${title} is waiting for approval before schools are notified.`,
      href: "/admin/dashboard?tab=events",
      schoolId: null,
    }
  ));
  publishEventRealtimeUpdate("organizer-event-submitted", { event });
  return successResponse(201, "Event submitted for Praavyo review", { event: serializeEvent(event) });
});
