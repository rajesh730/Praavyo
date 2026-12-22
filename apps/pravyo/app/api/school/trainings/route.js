import { defineRoute } from "@/lib/infrastructure/routeHandler";
import Training from "@/models/Training";
import TrainingRegistration from "@/models/TrainingRegistration";
import User from "@/models/User";
import { schoolMatchesAudience } from "@/lib/schools/schoolAudience";
import { isOrganizerTraining, ORGANIZER_FIELDS, registrationCertificates, serializeRegistration, serializeTraining } from "@/lib/trainings/trainings";
import { successResponse } from "@/lib/infrastructure/apiResponse";

export const dynamic = "force-dynamic";

/**
 * GET — trainings the school can see: every published or closed training,
 * each with this school's registration (and certificates once completed).
 * An organisation's training shows only to the schools it was approved for;
 * drafts and offers waiting for approval are never shown.
 */
export const GET = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Failed to load trainings" }, async ({ session }) => {
  const school = session.user.id;
  const [trainings, registrations, profile] = await Promise.all([
    Training.find({ status: { $in: ["PUBLISHED", "CLOSED"] } }).sort({ publishedAt: -1, createdAt: -1 }).populate("organizer", ORGANIZER_FIELDS).lean(),
    TrainingRegistration.find({ school }).lean(),
    User.findById(school).select("province district municipality").lean(),
  ]);
  const certificates = await registrationCertificates(registrations.map((row) => row._id));
  const registrationBy = new Map(registrations.map((row) => [String(row.training), row]));

  return successResponse(200, "Trainings loaded", {
    trainings: trainings
      .filter(
        (training) =>
          !isOrganizerTraining(training) ||
          registrationBy.has(String(training._id)) ||
          schoolMatchesAudience(profile, training.targeting || {})
      )
      .map((training) => {
        const registration = registrationBy.get(String(training._id));
        return serializeTraining(training, {
          registration: registration
            ? serializeRegistration(registration, { certificates: certificates.get(String(registration._id)) || [] })
            : null,
        });
      })
      // A closed training stays listed only for schools that took part.
      .filter((training) => training.status === "PUBLISHED" || training.registration),
  });
});
