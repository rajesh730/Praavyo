import Student from "@/models/Student";
import SchoolConfig from "@/models/SchoolConfig";
import { resolveStudentSection } from "@/lib/academics/gradeSections";
import { normalizeGradeValue } from "@/lib/academics/schoolGrades";
import { checkStudentIemis } from "@/lib/identity/iemisRegistry";
import { findStudentDuplicateMatches } from "@/lib/students/studentDuplicateCheck";
import { OFF_ROSTER_STATUSES } from "@pravyo/db/studentStatus";

const refuse = (status, message, code, details) => ({ error: { status, message, code, details } });

/**
 * Every check before a student takes a place in a school's list. Shared by
 * "Add student" and by connecting a student's own account, so both follow the
 * same rules. Returns `{ error }` or `{ value }` with the cleaned details.
 */
export async function checkStudentPlacement({ schoolId, details, duplicateConfirmed = false }) {
  const { firstName, lastName, grade, section, rollNumber, registrationNumber, iemisNumber } = details;
  const required = {
    firstName,
    lastName,
    grade,
    rollNumber,
    registrationNumber: String(registrationNumber || "").trim(),
  };
  const missing = Object.keys(required).find((name) => !required[name]);
  if (missing) return refuse(400, `Missing required field: ${missing}`);

  const normalizedGrade = normalizeGradeValue(grade);
  const normalizedRollNumber = String(rollNumber).trim();

  const duplicateMatches = await findStudentDuplicateMatches({
    schoolId,
    input: {
      firstName,
      lastName,
      name: `${firstName || ""} ${lastName || ""}`.trim(),
      dateOfBirth: details.dateOfBirth,
      grade: normalizedGrade,
      registrationNumber,
      iemisNumber,
      parentName: details.parentName,
      parentContactNumber: details.parentContactNumber,
      parentEmail: details.parentEmail,
    },
  });
  if (duplicateMatches.length) {
    const hardDuplicate = duplicateMatches.find((match) => match.hard);
    if (hardDuplicate || !duplicateConfirmed) {
      return refuse(
        409,
        hardDuplicate
          ? "This student is already registered here. Do not create another account."
          : "A student with this information already exists here. Is this the same student?",
        hardDuplicate ? "STUDENT_ALREADY_REGISTERED" : "POSSIBLE_STUDENT_DUPLICATE",
        {
          requiresConfirmation: !hardDuplicate,
          canConfirmDifferent: !hardDuplicate,
          matches: duplicateMatches.slice(0, 3),
        }
      );
    }
  }

  // A grade with configured sections needs every student placed in one.
  const schoolConfig = await SchoolConfig.findOne({ school: schoolId }).select("gradeSections").lean();
  const placement = resolveStudentSection(normalizedGrade, section, schoolConfig?.gradeSections || []);
  if (placement.error) return refuse(400, placement.error);

  // Graduated, transferred and inactive students release their roll number.
  const existingRollNumber = await Student.findOne({
    school: schoolId,
    grade: normalizedGrade,
    rollNumber: normalizedRollNumber,
    isDeleted: { $ne: true },
    status: { $nin: OFF_ROSTER_STATUSES },
  });
  if (existingRollNumber) {
    return refuse(409, `Roll number ${normalizedRollNumber} already exists in ${normalizedGrade}`);
  }

  // A registration number identifies one student within the school.
  const normalizedRegistrationNumber = String(registrationNumber).trim();
  // Compulsory and unique across the platform (lib/identity/iemisRegistry.js).
  const { iemisNumber: normalizedIemisNumber, error: iemisError } = await checkStudentIemis(iemisNumber);
  if (iemisError) return refuse(iemisError.includes("already") ? 409 : 400, iemisError);
  const existingRegistration = await Student.findOne({
    school: schoolId,
    registrationNumber: normalizedRegistrationNumber,
    isDeleted: { $ne: true },
  }).select("name").lean();
  if (existingRegistration) {
    return refuse(409, `Registration number ${normalizedRegistrationNumber} already belongs to ${existingRegistration.name}`);
  }

  return {
    value: {
      grade: normalizedGrade,
      section: placement.section,
      rollNumber: normalizedRollNumber,
      registrationNumber: normalizedRegistrationNumber,
      iemisNumber: normalizedIemisNumber,
    },
  };
}
