import Training from "@/models/Training";
import TrainingRegistration from "@/models/TrainingRegistration";
import Achievement from "@/models/Achievement";
import "@/models/User";
import {
  completeRegistration,
  isId,
  isLive,
  isOrganizerTraining,
  loadManagedTraining,
  ORGANIZER_FIELDS,
  parseTraining,
  registrationCertificates,
  reopenRegistration,
  returnAttendance,
  serializeRegistration,
  serializeTraining,
  trainingHost,
} from "@/lib/trainings/trainings";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { assertSelectedSchoolsActive, cleanAudienceTargeting } from "@/lib/schools/schoolAudience";
import { announceSubmission, assertActiveOrganizer } from "@/lib/talent/organizerReviews";
import {
  announceTraining,
  notifyAttendanceReturned,
  notifyRegistrationClosed,
  notifyTrainingCompleted,
  remindAttendance,
  withdrawTrainingCompletion,
} from "@/lib/notifications/trainingNotifications";

/**
 * Running trainings: one implementation for Praavyo (/api/admin/trainings,
 * every training) and for an organisation (/api/organizer/trainings, only its
 * own, and only what Praavyo approved). loadManagedTraining decides access.
 */
const isAdmin = (session) => session.user.role === "SUPER_ADMIN";

/** What whoever runs the training sees; schools never get these fields. */
const forDesk = (training, extra = {}) =>
  serializeTraining(training, {
    targeting: isOrganizerTraining(training) ? training.targeting || null : null,
    reviewReason: training.reviewReason || "",
    ...extra,
  });

// The change is saved; a failed notice must not undo it.
async function quietly(task, label) {
  try {
    return await task();
  } catch (error) {
    console.error(`[trainings] ${label} failed:`, error);
    return 0;
  }
}

export async function listManagedTrainings(session) {
  const filter = isAdmin(session)
    ? // Offers still being decided are in Approvals, not among running trainings.
      { $or: [{ ownerType: { $ne: "ORGANIZER" } }, { status: { $in: ["PUBLISHED", "CLOSED"] } }] }
    : { ownerType: "ORGANIZER", organizer: session.user.id };
  const trainings = await Training.find(filter).sort({ createdAt: -1 }).populate("organizer", ORGANIZER_FIELDS).lean();
  const counts = await TrainingRegistration.aggregate([
    { $match: { training: { $in: trainings.map((row) => row._id) } } },
    {
      $group: {
        _id: "$training",
        schools: { $sum: 1 },
        completed: { $sum: { $cond: [{ $eq: ["$status", "COMPLETED"] }, 1, 0] } },
        // Attendance received, certificates not yet issued.
        awaiting: { $sum: { $cond: [{ $eq: ["$status", "SUBMITTED"] }, 1, 0] } },
        participants: { $sum: { $size: "$participants" } },
        present: {
          $sum: {
            $size: { $filter: { input: "$participants", as: "person", cond: { $eq: ["$$person.attendance", "PRESENT"] } } },
          },
        },
      },
    },
  ]);
  const countBy = new Map(counts.map((row) => [String(row._id), row]));
  return trainings.map((training) => {
    const count = countBy.get(String(training._id)) || {};
    return forDesk(training, {
      schoolCount: count.schools || 0,
      completedCount: count.completed || 0,
      awaitingCount: count.awaiting || 0,
      participantCount: count.participants || 0,
      presentCount: count.present || 0,
    });
  });
}

async function organizerInput(body) {
  const targeting = cleanAudienceTargeting(body?.targeting || {});
  await assertSelectedSchoolsActive(targeting);
  const data = parseTraining(body);
  if (data.registrationDeadline && data.registrationDeadline < new Date()) {
    throw new APIError("The registration deadline must be in the future.", 400, "VALIDATION_ERROR");
  }
  if (data.description.length < 10) throw new APIError("Describe what the training covers.", 400, "VALIDATION_ERROR");
  return { ...data, targeting };
}

/** Praavyo creates a draft or publishes at once; an organisation always submits for approval. */
export async function createManagedTraining(session, body, request) {
  if (!isAdmin(session)) {
    assertActiveOrganizer(session);
    const training = await Training.create({
      ...(await organizerInput(body)),
      ownerType: "ORGANIZER",
      organizer: session.user.id,
      createdBy: session.user.id,
      status: "PENDING",
      submittedAt: new Date(),
    });
    await announceSubmission({ kind: "TRAINING", id: training._id, title: training.title, session, request });
    return { training: forDesk(training.toObject()), schoolsNotified: 0 };
  }
  const publish = body?.publish === true;
  const training = await Training.create({
    ...parseTraining(body),
    status: publish ? "PUBLISHED" : "DRAFT",
    publishedAt: publish ? new Date() : null,
    createdBy: session.user.id,
  });
  const schoolsNotified = publish ? await quietly(() => announceTraining(training), "announcing to schools") : 0;
  return { training: forDesk(training.toObject()), schoolsNotified };
}

export async function getManagedTraining(session, id) {
  const training = await loadManagedTraining(id, session);
  const registrations = await TrainingRegistration.find({ training: training._id })
    .populate("school", "schoolName")
    .sort({ registeredAt: 1 })
    .lean();
  const certificates = await registrationCertificates(registrations.map((row) => row._id));
  return {
    training: forDesk(training.toObject()),
    registrations: registrations.map((row) => serializeRegistration(row, { certificates: certificates.get(String(row._id)) || [] })),
  };
}

/**
 * `{ action: "publish" | "close" | "reopen" }` changes the status; anything
 * else edits the details. The audience is fixed once any school registered.
 * What Praavyo approved stays as approved: an organisation can then only move
 * the registration deadline.
 */
export async function updateManagedTraining(session, id, body, request) {
  const training = await loadManagedTraining(id, session);
  const organizer = !isAdmin(session);
  if (organizer) assertActiveOrganizer(session);
  let after = null;

  if (body.action === "publish" || body.action === "reopen") {
    if (!["DRAFT", "CLOSED", "PUBLISHED"].includes(training.status) || (organizer && training.status !== "CLOSED")) {
      throw new APIError("Praavyo has to approve this training before schools can see it.", 409, "NEEDS_APPROVAL");
    }
    // First publish tells every school (bell + Received Notices).
    if (training.status === "DRAFT") after = () => announceTraining(training);
    training.status = "PUBLISHED";
    training.publishedAt = training.publishedAt || new Date();
  } else if (body.action === "close") {
    if (training.status !== "PUBLISHED") throw new APIError("Only a published training can close registration.", 409, "INVALID_STATE");
    training.status = "CLOSED";
    // Registered schools learn the next step: attendance after the training.
    after = () => notifyRegistrationClosed(training);
  } else if (organizer && isLive(training)) {
    training.registrationDeadline = parseTraining({ title: training.title, audience: training.audience, registrationDeadline: body.registrationDeadline || "" }).registrationDeadline;
  } else if (organizer) {
    // Not approved yet: the corrected version goes (back) to Praavyo.
    Object.assign(training, await organizerInput(body), { status: "PENDING", submittedAt: new Date(), reviewReason: "" });
  } else {
    const data = parseTraining(body);
    if (data.audience !== training.audience && (await TrainingRegistration.exists({ training: training._id }))) {
      throw new APIError("Schools have already registered, so the audience can no longer change.", 409, "AUDIENCE_LOCKED");
    }
    Object.assign(training, data);
  }
  await training.save();
  if (training.status === "PENDING") {
    await announceSubmission({ kind: "TRAINING", id: training._id, title: training.title, session, request });
  }
  const schoolsNotified = after ? await quietly(after, `${body.action} notices`) : 0;
  return { training: forDesk(training.toObject()), schoolsNotified };
}

/** Only while nobody is certified; an organisation only before approval. */
export async function deleteManagedTraining(session, id) {
  const training = await loadManagedTraining(id, session);
  if (!isAdmin(session) && isLive(training)) {
    throw new APIError("Schools can already see this training. Close its registration instead.", 409, "ALREADY_PUBLISHED");
  }
  if (await Achievement.exists({ training: training._id })) {
    throw new APIError("Certificates were issued for this training, so it cannot be deleted.", 409, "HAS_CERTIFICATES");
  }
  await TrainingRegistration.deleteMany({ training: training._id });
  await training.deleteOne();
}

/**
 * Act on one school's registration:
 *   `{ action: "complete", trainingDate? }` issue certificates to those the
 *       school marked present (the date defaults to the school's);
 *   `{ action: "return", reason }` send the attendance back to correct;
 *   `{ action: "remind" }` ask the school for its attendance;
 *   `{ action: "reopen" }` undo a completion: certificates are withdrawn.
 */
export async function actOnRegistration(session, trainingId, registrationId, body) {
  const training = await loadManagedTraining(trainingId, session);
  if (!isAdmin(session)) assertActiveOrganizer(session);
  if (!isId(registrationId)) throw new APIError("Registration not found", 404, "NOT_FOUND");
  const registration = await TrainingRegistration.findOne({ _id: registrationId, training: training._id }).populate("school", "schoolName");
  if (!registration) throw new APIError("Registration not found", 404, "NOT_FOUND");

  let message;
  let notice = null;
  if (body.action === "complete") {
    const issued = await completeRegistration(training, registration, { trainingDate: body.trainingDate, actorId: session.user.id });
    message = `${issued} certificate${issued === 1 ? "" : "s"} issued`;
    const person = training.audience === "TEACHERS" ? "teacher" : "student";
    notice = async () => {
      const certificates = (await registrationCertificates([registration._id])).get(String(registration._id)) || [];
      return notifyTrainingCompleted(
        training,
        registration,
        certificates.map((row) => ({ _id: row.id, [person]: row.personId, certificateUrl: row.url }))
      );
    };
  } else if (body.action === "return") {
    await returnAttendance(registration, body.reason);
    message = "Attendance sent back to the school";
    notice = () => notifyAttendanceReturned(training, registration);
  } else if (body.action === "remind") {
    if (registration.status !== "REGISTERED") throw new APIError("This school has already sent its attendance.", 409, "INVALID_STATE");
    const sent = await remindAttendance(training, registration).catch((error) => {
      console.error("[trainings] reminder failed:", error);
      throw new APIError("The reminder could not be sent. Please try again.", 500, "NOTIFY_FAILED");
    });
    message = sent ? "Reminder sent to the school" : "Already reminded today";
  } else if (body.action === "reopen") {
    if (registration.status !== "COMPLETED") throw new APIError("This school's certificates are not issued yet.", 409, "INVALID_STATE");
    await reopenRegistration(registration, { actor: { id: session.user.id, role: session.user.role }, host: trainingHost(training) });
    message = "Certificates withdrawn";
    notice = () => withdrawTrainingCompletion(training, registration);
  } else {
    throw new APIError("Choose complete, return, remind or reopen.", 400, "VALIDATION_ERROR");
  }
  if (notice) await quietly(notice, `${body.action} notices`);

  const certificates = await registrationCertificates([registration._id]);
  return {
    message,
    registration: serializeRegistration(registration.toObject(), { certificates: certificates.get(String(registration._id)) || [] }),
  };
}
