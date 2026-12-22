import { defineRoute } from "@/lib/infrastructure/routeHandler";
import TrainingRegistration from "@/models/TrainingRegistration";
import User from "@/models/User";
import { runAfterResponse } from "@/lib/infrastructure/afterResponse";
import { schoolMatchesAudience } from "@/lib/schools/schoolAudience";
import { notifyTrainingHost } from "@/lib/notifications/organizerNotifications";
import {
  cancelRegistration,
  isLive,
  isOrganizerTraining,
  loadTraining,
  saveAttendance,
  saveRegistration,
  schoolRoster,
  serializeRegistration,
  serializeTraining,
  trainingHost,
} from "@/lib/trainings/trainings";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import { notifyTrainingRegistration, withdrawTrainingRegistration } from "@/lib/notifications/trainingNotifications";

export const dynamic = "force-dynamic";

/** Approved or Praavyo's own, and meant for this school (or already joined). */
async function visibleTraining(id, schoolId) {
  const training = await loadTraining(id);
  let visible = isLive(training);
  if (visible && isOrganizerTraining(training)) {
    const school = await User.findById(schoolId).select("province district municipality").lean();
    visible =
      schoolMatchesAudience(school, training.targeting || {}) ||
      Boolean(await TrainingRegistration.exists({ training: training._id, school: schoolId }));
  }
  if (!visible) throw new APIError("Training not found", 404, "NOT_FOUND");
  return training;
}

function tellHost(training, registration, session, kind, count) {
  return notifyTrainingHost(training, {
    kind,
    count,
    registrationId: registration._id,
    schoolName: session.user.schoolName || session.user.name,
  });
}

/** GET — the training, who the school can register, and its current registration. */
export const GET = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Failed to load the training" }, async ({ params, session }) => {
  const training = await visibleTraining(params.id, session.user.id);
  const [roster, registration] = await Promise.all([
    schoolRoster(training, session.user.id),
    TrainingRegistration.findOne({ training: training._id, school: session.user.id }).lean(),
  ]);
  return successResponse(200, "Training loaded", {
    training: serializeTraining(training.toObject()),
    roster,
    registration: registration ? serializeRegistration(registration) : null,
  });
});

/** PUT `{ mode, grades, participants }` — register, or change who is registered. */
export const PUT = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Failed to register" }, async ({ request, params, session }) => {
  const training = await visibleTraining(params.id, session.user.id);
  const joinedBefore = await TrainingRegistration.exists({ training: training._id, school: session.user.id });
  const registration = await saveRegistration(training, session.user.id, await request.json().catch(() => ({})));
  // The list is saved; telling students and guardians must not undo it.
  await notifyTrainingRegistration(training, registration).catch((error) =>
    console.error("[trainings] registration notices failed:", error)
  );
  if (!joinedBefore) runAfterResponse(() => tellHost(training, registration, session, "REGISTERED", registration.participants.length));
  return successResponse(200, "Registration saved", { registration: serializeRegistration(registration.toObject()) });
});

/**
 * PATCH `{ marks: { personId: "PRESENT" | "ABSENT" | null }, trainingDate, submit }`
 * — mark attendance after the training; `submit: true` sends it to the host.
 */
export const PATCH = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Failed to save the attendance" }, async ({ request, params, session }) => {
  const training = await visibleTraining(params.id, session.user.id);
  const body = await request.json().catch(() => ({}));
  const registration = await saveAttendance(training, session.user.id, body, { actorId: session.user.id });
  if (body.submit) {
    const present = registration.participants.filter((row) => row.attendance === "PRESENT").length;
    runAfterResponse(() => tellHost(training, registration, session, "ATTENDANCE", present));
  }
  return successResponse(200, body.submit ? `Attendance sent to ${trainingHost(training)}` : "Attendance saved", {
    registration: serializeRegistration(registration.toObject()),
  });
});

/** DELETE — withdraw the school's registration (not once completed). */
export const DELETE = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Failed to cancel the registration" }, async ({ params, session }) => {
  const training = await visibleTraining(params.id, session.user.id);
  await cancelRegistration(training, session.user.id);
  await withdrawTrainingRegistration(training, session.user.id).catch((error) =>
    console.error("[trainings] withdrawing registration notices failed:", error)
  );
  return successResponse(200, "Registration cancelled", {});
});
