import { openAtStart } from "@/lib/portfolio/studentPublicProfile";
import { after } from "next/server";
import connectDB from "../../../../lib/infrastructure/db.js";
import Student from "../../../../models/Student.js";
import AcademicYear from "../../../../models/AcademicYear.js";
import { hashPassword } from "../../../../lib/auth/credentialGenerator.js";
import { successResponse, errorResponse } from "../../../../lib/infrastructure/apiResponse.js";
import {
  getSessionSchoolId,
  requireInstitutionRegistrationSession,
} from "../../../../lib/auth/authz.js";
import {
  generatePlatformStudentId,
  generateUniqueStudentUsername,
} from "../../../../lib/students/studentIdentity.js";
import {
  ensureActiveAcademicYear,
  makeEnrollmentEntry,
} from "../../../../lib/students/studentEnrollment.js";
import { DEFAULT_STUDENT_PASSWORD } from "@/lib/auth/passwordGenerator";
import { emailTraining } from "@/lib/freeTraining/emailTraining";
import { sendAddedBySchoolEmails } from "@/lib/infrastructure/emailService";
import { checkStudentPlacement } from "@/lib/students/studentPlacement";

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

    const { value: placement, error: placementError } = await checkStudentPlacement({
      schoolId,
      duplicateConfirmed,
      details: {
        firstName, lastName, grade, section, rollNumber, registrationNumber, iemisNumber,
        dateOfBirth, parentName, parentContactNumber, parentEmail,
      },
    });
    if (placementError) {
      return errorResponse(placementError.status, placementError.message, placementError.code, placementError.details);
    }

    const initialPassword = String(password || "").trim() || DEFAULT_STUDENT_PASSWORD;

    // Hash password
    const hashedPassword = await hashPassword(initialPassword);

    // Student email is optional and distinct from guardian email.
    if (email) {
      // Any record counts, also a student's own (independent) account: the
      // database keeps one record per email.
      const existingEmail = await Student.exists({ email: String(email).trim().toLowerCase() });
      if (existingEmail) {
        return errorResponse(409, `Email ${email} already belongs to a Praavyo student. Leave it empty or use another.`);
      }
    }

    const generatedUsername = await generateUniqueStudentUsername(Student, {
      firstName,
      grade: placement.grade,
      rollNumber: placement.rollNumber,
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
      grade: placement.grade,
      section: placement.section,
      rollNumber: placement.rollNumber,
      registrationNumber: placement.registrationNumber,
      iemisNumber: placement.iemisNumber,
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
      publicProfile: openAtStart(),

      // Journey / history — first enrollment
      enrollments: [
        makeEnrollmentEntry({
          school: schoolId,
          schoolName: schoolNameSnapshot,
          grade: placement.grade,
          rollNumber: placement.rollNumber,
          section: placement.section,
          academicYear,
        }),
      ],
    });

    await newStudent.save();
    after(async () => {
      await sendAddedBySchoolEmails("STUDENT", [{ email: newStudent.email, name: newStudent.name }]);
      await emailTraining([{ email: newStudent.email }, { email: newStudent.parentEmail, language: "ne" }]);
    });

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
