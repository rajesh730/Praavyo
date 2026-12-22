import connectDB from "../../../../lib/infrastructure/db.js";
import Student from "../../../../models/Student.js";
import AcademicYear from "../../../../models/AcademicYear.js";
import SchoolConfig from "../../../../models/SchoolConfig.js";
import { resolveStudentSection } from "../../../../lib/academics/gradeSections.js";
import { hashPassword } from "../../../../lib/auth/credentialGenerator.js";
import { successResponse, errorResponse } from "../../../../lib/infrastructure/apiResponse.js";
import {
  getSessionSchoolId,
  isActiveStudentQuery,
  requireInstitutionRegistrationSession,
} from "../../../../lib/auth/authz.js";
import {
  generatePlatformStudentId,
  generateUniqueStudentUsername,
} from "../../../../lib/students/studentIdentity.js";
import { normalizeGradeValue } from "../../../../lib/academics/schoolGrades.js";
import {
  ensureActiveAcademicYear,
  makeEnrollmentEntry,
} from "../../../../lib/students/studentEnrollment.js";
import { checkStudentIemis } from "@/lib/identity/iemisRegistry";
import { OFF_ROSTER_STATUSES } from "@pravyo/db/studentStatus";
import { DEFAULT_STUDENT_PASSWORD } from "@/lib/auth/passwordGenerator";
import { findStudentDuplicateMatches } from "@/lib/students/studentDuplicateCheck";

export async function POST(req) {
  try {
    const { session, error } = await requireInstitutionRegistrationSession();
    if (error) return error;

    const schoolId = getSessionSchoolId(session);
    if (!schoolId) {
      return errorResponse(403, "Forbidden", "FORBIDDEN");
    }

    await connectDB();

    const {
      // Login credentials
      password,
      duplicateConfirmed = false,

      // Student details
      firstName,
      lastName,
      dateOfBirth,
      gender,
      phone,
      grade,
      section,
      rollNumber,
      registrationNumber,
      iemisNumber,
      address,
      bloodGroup,

      // Parent details
      guardianRelationship,
      parentName,
      parentContactNumber,
      parentEmail,
      parentAlternativeContact,

      // School reference
      email,
    } = await req.json();

    // Validate only required fields (parent details are now optional)
    const requiredFields = [
      { value: firstName, name: "firstName" },
      { value: lastName, name: "lastName" },
      { value: grade, name: "grade" },
      { value: rollNumber, name: "rollNumber" },
      { value: String(registrationNumber || "").trim(), name: "registrationNumber" },
    ];

    for (const field of requiredFields) {
      if (!field.value) {
        return errorResponse(400, `Missing required field: ${field.name}`);
      }
    }

    const normalizedGrade = normalizeGradeValue(grade);
    const normalizedRollNumber = String(rollNumber).trim();

    const duplicateMatches = await findStudentDuplicateMatches({
      schoolId,
      input: {
        firstName,
        lastName,
        name: `${firstName || ""} ${lastName || ""}`.trim(),
        dateOfBirth,
        grade: normalizedGrade,
        registrationNumber,
        iemisNumber,
        parentName,
        parentContactNumber,
        parentEmail,
      },
    });
    if (duplicateMatches.length) {
      const hardDuplicate = duplicateMatches.find((match) => match.hard);
      if (hardDuplicate || !duplicateConfirmed) {
        return errorResponse(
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

    const initialPassword = String(password || "").trim() || DEFAULT_STUDENT_PASSWORD;

    // A grade with configured sections needs every student placed in one.
    const schoolConfig = await SchoolConfig.findOne({ school: schoolId }).select("gradeSections").lean();
    const placement = resolveStudentSection(normalizedGrade, section, schoolConfig?.gradeSections || []);
    if (placement.error) {
      return errorResponse(400, placement.error);
    }

    // Hash password
    const hashedPassword = await hashPassword(initialPassword);

    // Check if roll number is already used by an on-roster student in this grade.
    // Graduated/transferred/inactive students release their roll number.
    const existingRollNumber = await Student.findOne({
      school: schoolId,
      grade: normalizedGrade,
      rollNumber: normalizedRollNumber,
      isDeleted: { $ne: true },
      status: { $nin: OFF_ROSTER_STATUSES },
    });

    if (existingRollNumber) {
      return errorResponse(
        409,
        `Roll number ${normalizedRollNumber} already exists in ${normalizedGrade}`
      );
    }

    // A registration number identifies one student within the school.
    const normalizedRegistrationNumber = String(registrationNumber).trim();
    // Compulsory and unique across the platform (lib/iemisRegistry.js).
    const { iemisNumber: normalizedIemisNumber, error: iemisError } = await checkStudentIemis(iemisNumber);
    if (iemisError) return errorResponse(iemisError.includes("already") ? 409 : 400, iemisError);
    const existingRegistration = await Student.findOne({
      school: schoolId,
      registrationNumber: normalizedRegistrationNumber,
      isDeleted: { $ne: true },
    }).select("name").lean();
    if (existingRegistration) {
      return errorResponse(
        409,
        `Registration number ${normalizedRegistrationNumber} already belongs to ${existingRegistration.name}`
      );
    }

    // Student email is optional and distinct from guardian email.
    if (email) {
      const existingEmail = await Student.findOne(
        isActiveStudentQuery({ email })
      );
      if (existingEmail) {
        return errorResponse(409, `Email ${email} is already registered`);
      }
    }

    const generatedUsername = await generateUniqueStudentUsername(Student, {
      firstName,
      grade: normalizedGrade,
      rollNumber: normalizedRollNumber,
      school: schoolId,
    });

    // Stamp the first enrollment with the school's current academic year so the
    // student's journey/history starts from registration.
    const academicYear = await ensureActiveAcademicYear(schoolId);
    const schoolNameSnapshot =
      session.user.schoolName || session.user.name || "";

    // Create new student
    const newStudent = new Student({
      // Login credentials
      platformStudentId: await generatePlatformStudentId(Student),
      username: generatedUsername,
      password: hashedPassword,

      // Student details
      firstName,
      lastName,
      name: `${firstName} ${lastName}`,
      email: email || undefined,
      dateOfBirth: new Date(dateOfBirth),
      gender,
      phone,
      grade: normalizedGrade,
      section: placement.section,
      rollNumber: normalizedRollNumber,
      registrationNumber: normalizedRegistrationNumber,
      iemisNumber: normalizedIemisNumber,
      address,
      bloodGroup,

      // Parent details
      guardianRelationship,
      parentName,
      parentContactNumber,
      parentEmail,
      parentAlternativeContact,

      // School reference
      school: schoolId,

      // Status
      status: "ACTIVE",

      // Journey / history — first enrollment
      enrollments: [
        makeEnrollmentEntry({
          school: schoolId,
          schoolName: schoolNameSnapshot,
          grade: normalizedGrade,
          rollNumber: normalizedRollNumber,
          section: placement.section,
          academicYear,
        }),
      ],
    });

    await newStudent.save();

    if (academicYear?._id) {
      await AcademicYear.updateOne(
        { _id: academicYear._id },
        { $inc: { "summary.admitted": 1 } }
      );
    }

    return successResponse(
      200,
      "Student registered successfully",
      {
        id: newStudent._id,
        platformStudentId: newStudent.platformStudentId,
        username: newStudent.username,
        password: initialPassword,
        name: newStudent.name,
        grade: newStudent.grade,
        parentName: newStudent.parentName,
        parentEmail: newStudent.parentEmail,
      }
    );
  } catch (error) {
    console.error("Student registration error:", error);
    return errorResponse(
      500,
      error.message || "Failed to register student"
    );
  }
}
