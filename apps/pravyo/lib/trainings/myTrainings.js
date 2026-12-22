import TrainingRegistration from "@/models/TrainingRegistration";
import Achievement from "@/models/Achievement";
import "@/models/Training";
import "@/models/User";
import { getActiveCertificateFilter } from "@/lib/events/certificates";
import { isLive, ORGANIZER_FIELDS, trainingHost } from "@/lib/trainings/trainings";

/**
 * The trainings one student or teacher was registered for, for their own (or
 * their guardian's) home page. The caller has already checked who is asking.
 * A teacher sees only the school they are signed in to.
 */
export async function trainingsForPerson({ studentId = null, teacherId = null, schoolId = null }) {
  const field = studentId ? "student" : "teacher";
  const personId = String(studentId || teacherId || "");
  if (!personId) return [];
  const registrations = await TrainingRegistration.find({
    [`participants.${field}`]: personId,
    ...(schoolId ? { school: schoolId } : {}),
  })
    .sort({ registeredAt: -1 })
    .limit(20)
    .populate({ path: "training", select: "title description duration status ownerType organizer", populate: { path: "organizer", select: ORGANIZER_FIELDS } })
    .lean();
  const visible = registrations.filter((row) => row.training && isLive(row.training));
  if (!visible.length) return [];

  const certificates = await Achievement.find({
    trainingRegistration: { $in: visible.map((row) => row._id) },
    [field]: personId,
    ...getActiveCertificateFilter(),
  })
    .select("trainingRegistration certificateUrl")
    .lean();
  const certificateBy = new Map(certificates.map((row) => [String(row.trainingRegistration), row.certificateUrl || `/certificates/${row._id}`]));

  return visible.map((row) => {
    const me = row.participants.find((person) => String(person[field]) === personId);
    const certificateUrl = certificateBy.get(String(row._id)) || "";
    return {
      id: String(row.training._id),
      title: row.training.title,
      description: row.training.description || "",
      duration: row.training.duration || "",
      host: trainingHost(row.training),
      trainingDate: row.status === "REGISTERED" ? null : row.trainingDate,
      certificateUrl,
      // While the school is still marking, attendance is its own draft.
      stage: certificateUrl
        ? "CERTIFIED"
        : row.status !== "REGISTERED" && me?.attendance === "ABSENT"
          ? "ABSENT"
          : row.status === "REGISTERED"
            ? "REGISTERED"
            : "ATTENDED",
    };
  });
}
