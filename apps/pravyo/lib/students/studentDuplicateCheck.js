import Student from "@/models/Student";
import { normalizeIemisNumber } from "@/lib/identity/iemis";

const PLACEHOLDER_VALUES = new Set(["", "-", "n/a", "na", "none", "to be added"]);

function clean(value) {
  const text = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  return PLACEHOLDER_VALUES.has(text) ? "" : text;
}

function digits(value) {
  return clean(value).replace(/\D/g, "");
}

function dateKey(value) {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function inputName(input) {
  return clean(input.name || `${input.firstName || ""} ${input.lastName || ""}`);
}

function inputParentName(input) {
  return clean(input.parentName);
}

function inputParentPhone(input) {
  return digits(input.parentContactNumber || input.parentPhone);
}

function inputParentEmail(input) {
  return clean(input.parentEmail);
}

function serializedMatch(student, matchingFields, hard) {
  return {
    id: String(student._id),
    name: student.name || `${student.firstName || ""} ${student.lastName || ""}`.trim(),
    grade: student.grade || "",
    section: student.section || "",
    rollNumber: student.rollNumber || "",
    registrationNumber: student.registrationNumber || "",
    status: student.status || "",
    matchingFields,
    hard,
  };
}

/**
 * Find records in one trusted school that could be the student being added.
 *
 * IEMIS and registration number are hard identity collisions. A matching
 * student name plus birth date/grade and the same guardian identity is a
 * probable duplicate and needs an explicit confirmation before creation.
 */
export async function findStudentDuplicateMatches({
  schoolId,
  input,
  excludeStudentId = null,
}) {
  if (!schoolId || !input) return [];

  const name = inputName(input);
  const iemisNumber = normalizeIemisNumber(input.iemisNumber);
  const registrationNumber = clean(input.registrationNumber);
  if (!name && !iemisNumber && !registrationNumber) return [];

  const conditions = [];
  if (iemisNumber) conditions.push({ iemisNumber });
  if (registrationNumber) conditions.push({ registrationNumber: input.registrationNumber });
  if (name) conditions.push({ name: new RegExp(`^${escapeRegExp(name)}$`, "i") });
  if (!conditions.length) return [];

  const query = {
    school: schoolId,
    isDeleted: { $ne: true },
    ...(excludeStudentId ? { _id: { $ne: excludeStudentId } } : {}),
    $or: conditions,
  };

  const candidates = await Student.find(query)
    .select("name firstName lastName grade section rollNumber registrationNumber iemisNumber dateOfBirth parentName parentContactNumber parentEmail status")
    .limit(50)
    .lean();

  const parentName = inputParentName(input);
  const parentPhone = inputParentPhone(input);
  const parentEmail = inputParentEmail(input);
  const studentDate = dateKey(input.dateOfBirth || input.dob);
  const studentGrade = clean(input.grade);

  return candidates
    .map((student) => {
      const matchingFields = [];
      const sameIemis = Boolean(iemisNumber && normalizeIemisNumber(student.iemisNumber) === iemisNumber);
      const sameRegistration = Boolean(
        registrationNumber && clean(student.registrationNumber) === registrationNumber
      );
      const sameName = Boolean(name && clean(student.name || `${student.firstName || ""} ${student.lastName || ""}`) === name);
      const sameDate = Boolean(studentDate && dateKey(student.dateOfBirth) === studentDate);
      const sameGrade = Boolean(studentGrade && clean(student.grade) === studentGrade);
      const sameParentName = Boolean(parentName && clean(student.parentName) === parentName);
      const sameParentPhone = Boolean(parentPhone && digits(student.parentContactNumber) === parentPhone);
      const sameParentEmail = Boolean(parentEmail && clean(student.parentEmail) === parentEmail);

      if (sameIemis) matchingFields.push("student IEMIS number");
      if (sameRegistration) matchingFields.push("registration number");
      if (sameName) matchingFields.push("student name");
      if (sameDate) matchingFields.push("date of birth");
      if (sameGrade) matchingFields.push("grade");
      if (sameParentName) matchingFields.push("guardian name");
      if (sameParentPhone) matchingFields.push("guardian phone");
      if (sameParentEmail) matchingFields.push("guardian email");

      const hard = sameIemis || sameRegistration;
      const sameGuardian = sameParentName && (sameParentPhone || sameParentEmail);
      const sameStudent = sameName && (sameDate || sameGrade);
      const probable = !hard && sameGuardian && sameStudent;

      if (!hard && !probable) return null;
      return serializedMatch(student, matchingFields, hard);
    })
    .filter(Boolean)
    .sort((left, right) => Number(right.hard) - Number(left.hard));
}

