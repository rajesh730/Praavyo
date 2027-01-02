import { openAtStart } from "@/lib/portfolio/studentPublicProfile";
import bcrypt from "bcryptjs";
import PlatformSetting from "@/models/PlatformSetting";
import Student from "@/models/Student";
import Teacher from "@/models/Teacher";
import User from "@/models/User";
import { isValidEmail, newPasswordProblem } from "@/lib/auth/passwordRecovery";
import { isMeaningfulValue } from "@/lib/parents/guardianRoster";
import { generatePlatformStudentId } from "@/lib/students/studentIdentity";
import { currentSchoolYearStart, needsGradeConfirmation, selfSignupGrade } from "@pravyo/core/independentStudents";

/**
 * Students who join Praavyo without a school. One account for everyone: this
 * creates an ordinary Student record, status INDEPENDENT, that a school can
 * connect to later. Design: docs/product/independent-student-accounts.md
 */

/** Super Admin → Settings. Off until it is switched on. */
export async function isSelfSignupOpen() {
  const settings = await PlatformSetting.findOne({ singletonKey: "platform" })
    .select("governance.independentStudentSignup")
    .lean();
  return settings?.governance?.independentStudentSignup === true;
}

// Only real text counts: an object sent in place of a value becomes "".
const text = (value) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "");

const PHONE = /^\+?[\d\s-]{7,20}$/;

/** The number people call to reach a student's family, or "". */
export const parentPhoneOf = (student) =>
  isMeaningfulValue(student?.parentContactNumber) ? String(student.parentContactNumber).trim() : "";

/** Name, grade, phones and school name: shared by sign-up and "My details". */
export function parseStudentDetails(body) {
  const firstName = text(body?.firstName);
  const middleName = text(body?.middleName);
  const lastName = text(body?.lastName);
  const grade = selfSignupGrade(text(body?.grade));
  const phone = text(body?.phone);
  const parentPhone = text(body?.parentPhone);
  const schoolName = text(body?.schoolName);
  if (!firstName || firstName.length > 60) return { error: "Enter your first name" };
  if (middleName.length > 60) return { error: "Enter a shorter middle name" };
  if (!lastName || lastName.length > 60) return { error: "Enter your last name" };
  if (!grade) return { error: "Choose your grade from the list" };
  if (parentPhone && !PHONE.test(parentPhone)) return { error: "Enter a valid phone number for your parent, or leave it empty" };
  if (phone && !PHONE.test(phone)) return { error: "Enter a valid phone number, or leave it empty" };
  if (schoolName.length > 160) return { error: "Enter a shorter school name" };
  return { value: { firstName, middleName, lastName, name: [firstName, middleName, lastName].filter(Boolean).join(" "), grade, phone, parentPhone, schoolName } };
}

export function parseSelfSignup(body) {
  const details = parseStudentDetails(body);
  if (details.error) return details;
  const email = text(body?.email).toLowerCase();
  if (!isValidEmail(email) || email.length > 200) return { error: "Enter a valid email address" };
  const password = typeof body?.password === "string" ? body.password : "";
  const problem = newPasswordProblem(password, "STUDENT");
  if (problem) return { error: problem.replace("Your new password", "Your password") };
  return { value: { ...details.value, email, password } };
}

/**
 * What the student says about their school. The Praavyo school is noted only
 * when exactly one approved school has that name. Either way it is a claim:
 * it never gives the school, or the student, access to anything.
 */
export async function claimedSchoolFor(schoolName) {
  if (!schoolName) return { name: "", school: null };
  const exact = new RegExp(`^${schoolName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
  const found = await User.find({ role: "SCHOOL_ADMIN", status: { $in: ["APPROVED", "SUBSCRIBED"] }, schoolName: exact })
    .select("_id")
    .limit(2)
    .lean();
  return { name: schoolName, school: found.length === 1 ? found[0]._id : null };
}

/** An email signs in one account only, so no student, teacher or school may share it. */
export async function isEmailTaken(email) {
  const found = await Promise.all([Student.exists({ email }), Teacher.exists({ email }), User.exists({ email })]);
  return found.some(Boolean);
}

export async function createIndependentStudent(value) {
  const [platformStudentId, claimedSchool, password] = await Promise.all([
    generatePlatformStudentId(Student),
    claimedSchoolFor(value.schoolName),
    bcrypt.hash(value.password, 10),
  ]);
  return Student.create({
    platformStudentId,
    // A school gives them its own username when it connects.
    username: platformStudentId.toLowerCase(),
    password,
    firstName: value.firstName,
    middleName: value.middleName || undefined,
    lastName: value.lastName,
    name: value.name,
    email: value.email,
    phone: value.phone || undefined,
    parentContactNumber: value.parentPhone || undefined,
    grade: value.grade,
    gradeYearStart: currentSchoolYearStart(),
    claimedSchool,
    status: "INDEPENDENT",
    publicProfile: openAtStart(),
  });
}

export function serializeStudentDetails(student) {
  return {
    firstName: student.firstName || "",
    middleName: student.middleName || "",
    lastName: student.lastName || "",
    name: student.name || "",
    email: student.email || "",
    phone: student.phone || "",
    parentPhone: parentPhoneOf(student),
    grade: student.grade || "",
    schoolName: student.claimedSchool?.name || "",
    platformStudentId: student.platformStudentId || "",
    emailConfirmed: Boolean(student.recoveryEmail && student.recoveryEmailVerifiedAt),
    gradeNeedsConfirmation: needsGradeConfirmation(student),
  };
}
