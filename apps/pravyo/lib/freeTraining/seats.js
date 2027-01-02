import { APIError } from "@/lib/infrastructure/apiResponse";
import { FREE_TRAINING, firstClassDay, phaseAt } from "@/lib/freeTraining/training";
import FreeTrainingList from "@/models/FreeTrainingList";
import { nepalDay } from "@/lib/shared/nepalTime";
import Student from "@/models/Student";
import "@/models/User";

const { id, seats } = FREE_TRAINING;
const load = () => FreeTrainingList.findById(id, "people classLink attendance").lean();
const FULL_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** What a person may know: how many seats are left, and their own place. */
export function placeOf(list, studentId, phase) {
  const people = list?.people || [];
  const index = studentId ? people.findIndex((person) => String(person.student) === String(studentId)) : -1;
  const hasSeat = index >= 0 && index < seats;
  return {
    seats,
    left: Math.max(0, seats - people.length),
    phase,
    mine: index < 0 ? null : hasSeat ? { seat: index + 1 } : { waiting: index - seats + 1 },
    classLink: hasSeat ? list.classLink || "" : "",
  };
}

export async function trainingFor(studentId, now = Date.now()) {
  return placeOf(await load(), studentId, phaseAt(now));
}

export async function register(studentId, now = Date.now()) {
  const phase = phaseAt(now);
  if (phase === "SOON") throw new APIError("Registration opens on Friday, 1 January at 10:00.", 409, "NOT_OPEN");
  if (phase !== "OPEN") throw new APIError("Registration is closed.", 409, "CLOSED");
  try {
    await FreeTrainingList.updateOne(
      { _id: id, "people.student": { $ne: studentId } },
      { $push: { people: { student: studentId, registeredAt: new Date(now) } } },
      { upsert: true }
    );
  } catch (error) {
    if (error?.code !== 11000) throw error;
    // Either already on the list, or two people made the list at the same
    // moment. Trying once more without making it is right for both.
    await FreeTrainingList.updateOne(
      { _id: id, "people.student": { $ne: studentId } },
      { $push: { people: { student: studentId, registeredAt: new Date(now) } } }
    );
  }
  return trainingFor(studentId, now);
}

/** Gives the seat back; the first one waiting has it from then on. */
export async function leave(studentId, now = Date.now()) {
  if (phaseAt(now) !== "OPEN") throw new APIError("Registration is closed.", 409, "CLOSED");
  await FreeTrainingList.updateOne({ _id: id }, { $pull: { people: { student: studentId } } });
  return trainingFor(studentId, now);
}

export async function listForAdmin() {
  const list = await load();
  const people = list?.people || [];
  const students = await Student.find({ _id: { $in: people.map((person) => person.student) } })
    .select("name grade school email recoveryEmail")
    .populate("school", "schoolName")
    .lean();
  const byId = new Map(students.map((student) => [String(student._id), student]));
  return {
    seats,
    classLink: list?.classLink || "",
    firstDay: firstClassDay(),
    today: nepalDay(),
    attendance: Object.fromEntries(Object.entries(list?.attendance || {}).map(([day, came]) => [day, came.map(String)])),
    people: people.map((person, index) => {
      const student = byId.get(String(person.student));
      return {
        id: String(person.student),
        place: index + 1,
        hasSeat: index < seats,
        name: student?.name || "Student",
        grade: student?.grade || "",
        school: student?.school?.schoolName || "",
        email: student?.recoveryEmail || student?.email || "",
        registeredAt: person.registeredAt,
      };
    }),
  };
}

/** Who came on one day of the class. Only students with a seat; saving again replaces that day. */
export async function saveAttendance({ day, came } = {}) {
  const real = FULL_DAY.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day);
  if (!real) throw new APIError("Choose the day of the class", 400, "BAD_DAY");
  if (day < firstClassDay()) throw new APIError("The class has not started on that day", 400, "BAD_DAY");
  if (day > nepalDay()) throw new APIError("That day has not come yet", 400, "BAD_DAY");
  const seated = new Set(((await load())?.people || []).slice(0, seats).map((person) => String(person.student)));
  if (!Array.isArray(came) || came.some((student) => !seated.has(String(student)))) throw new APIError("The list changed. Open the page again.", 409, "CHANGED");
  await FreeTrainingList.updateOne({ _id: id }, { $set: { [`attendance.${day}`]: [...new Set(came.map(String))] } });
  return listForAdmin();
}

export async function saveClassLink(value) {
  const classLink = String(value || "").trim();
  const valid = !classLink || (classLink.length <= 500 && URL.canParse(classLink) && new URL(classLink).protocol === "https:");
  if (!valid) throw new APIError("Paste the full link of the class, starting with https://", 400, "BAD_LINK");
  await FreeTrainingList.updateOne({ _id: id }, { $set: { classLink } }, { upsert: true });
  return listForAdmin();
}
