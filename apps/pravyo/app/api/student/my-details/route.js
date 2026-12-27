import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import Student from "@/models/Student";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";
import { claimedSchoolFor, parentPhoneOf, parseStudentDetails, serializeStudentDetails } from "@/lib/students/independentStudents";
import { currentSchoolYearStart } from "@pravyo/core/independentStudents";
import { isIndependentStudentStatus } from "@pravyo/db/studentStatus";

export const dynamic = "force-dynamic";

const FIELDS = "status firstName middleName lastName name email phone parentContactNumber grade gradeYearStart claimedSchool platformStudentId recoveryEmail recoveryEmailVerifiedAt";

async function independentStudent(session) {
  const student = await Student.findOne(buildOwnRecordsLookupForSession(session)).select(FIELDS).lean();
  if (!student) throw new APIError("Student account not found", 404, "NOT_FOUND");
  if (!isIndependentStudentStatus(student.status)) {
    throw new APIError("Your school keeps these details. Ask your school to correct them.", 403, "SCHOOL_MANAGED");
  }
  return student;
}

/** GET: the student's own details. With a school they are the school's record: read only. */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Failed to load your details" }, async ({ session }) => {
  const student = await Student.findOne(buildOwnRecordsLookupForSession(session))
    .select(`${FIELDS} iemisNumber rollNumber school`)
    .populate("school", "schoolName")
    .lean();
  if (!student) throw new APIError("Student account not found", 404, "NOT_FOUND");
  const details = serializeStudentDetails(student);
  if (isIndependentStudentStatus(student.status)) return successResponse(200, "Loaded", details);
  return successResponse(200, "Loaded", {
    ...details,
    managedBySchool: true,
    gradeNeedsConfirmation: false,
    schoolName: student.school?.schoolName || "",
    iemisNumber: student.iemisNumber || "",
    rollNumber: student.rollNumber || "",
  });
});

/** PATCH: correct them, and confirm the grade for this school year. */
export const PATCH = defineRoute({ roles: ["STUDENT"], errorMessage: "Failed to save your details" }, async ({ request, session }) => {
  const student = await independentStudent(session);
  const { value, error } = parseStudentDetails(await request.json().catch(() => null));
  if (error) throw new APIError(error, 400, "VALIDATION_ERROR");
  // Organisers may already count on it: a public profile and joined events need a number to call.
  if (!value.parentPhone && parentPhoneOf(student)) throw new APIError("You can change your parent's phone number, but not remove it.", 400, "VALIDATION_ERROR");
  const changes = {
    firstName: value.firstName,
    middleName: value.middleName,
    lastName: value.lastName,
    name: value.name,
    grade: value.grade,
    phone: value.phone,
    parentContactNumber: value.parentPhone,
    gradeYearStart: currentSchoolYearStart(),
    claimedSchool: await claimedSchoolFor(value.schoolName),
  };
  // Still independent at the moment of writing: a school may have just
  // connected the account, and its details must not be overwritten.
  await Student.updateOne({ _id: student._id, status: "INDEPENDENT" }, { $set: changes });
  return successResponse(200, "Your details are saved", serializeStudentDetails({ ...student, ...changes }));
});
