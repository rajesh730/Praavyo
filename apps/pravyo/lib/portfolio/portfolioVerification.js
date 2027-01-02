import crypto from "crypto";
import User from "@/models/User";
import Teacher from "@/models/Teacher";
import TeacherMembership from "@pravyo/db/models/TeacherMembership";
import UserNotification from "@pravyo/db/models/UserNotification";
import { pushUserNotifications } from "@/lib/notifications/devicePush";

/**
 * How a portfolio entry (PortfolioEntry) becomes VERIFIED:
 *
 *   TEACHER       a student asks a teacher who works now at a school the
 *                 student studied at; the teacher confirms in one tap
 *                 (/teacher/verifications). Works after the student left.
 *   ISSUER_EMAIL  the owner (student or teacher) gives the organisation's
 *                 email; it gets a link (/portfolio/verify/<token>) that
 *                 confirms or declines without an account. Only a hash of the
 *                 link's secret is stored, and the link expires.
 */

export const ISSUER_LINK_DAYS = 14;
const LIVE_SCHOOL_STATUSES = ["APPROVED", "SUBSCRIBED"];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const isValidIssuerEmail = (value) => EMAIL_PATTERN.test(String(value || "").trim());

/** A new link secret and the hash that is stored in its place. */
export function createIssuerToken() {
  const token = crypto.randomBytes(32).toString("hex");
  return { token, tokenHash: hashIssuerToken(token) };
}

export function hashIssuerToken(token) {
  return crypto.createHash("sha256").update(String(token || "")).digest("hex");
}

/** Every school a student has studied at on Praavyo, as id strings. */
export function schoolsOfStudent(student) {
  const ids = new Set();
  if (student?.school) ids.add(String(student.school));
  for (const entry of student?.enrollments || []) {
    if (entry?.school) ids.add(String(entry.school));
  }
  return [...ids];
}

/**
 * Teachers a student may ask: those ACTIVE now at a live school the student
 * studied at. `[{ teacherId, name, designation, schoolId, schoolName }]`.
 */
export async function verifiersForStudent(student) {
  const schoolIds = schoolsOfStudent(student);
  if (!schoolIds.length) return [];
  const schools = await User.find({ _id: { $in: schoolIds }, role: "SCHOOL_ADMIN", status: { $in: LIVE_SCHOOL_STATUSES } })
    .select("schoolName name")
    .lean();
  if (!schools.length) return [];
  const schoolName = new Map(schools.map((school) => [String(school._id), school.schoolName || school.name || "School"]));
  const memberships = await TeacherMembership.find({ school: { $in: [...schoolName.keys()] }, status: "ACTIVE" })
    .select("teacher school designation")
    .lean();
  if (!memberships.length) return [];
  const teachers = await Teacher.find({ _id: { $in: memberships.map((row) => row.teacher) }, isDeleted: { $ne: true } })
    .select("name")
    .lean();
  const teacherName = new Map(teachers.map((teacher) => [String(teacher._id), teacher.name]));
  return memberships
    .filter((row) => teacherName.has(String(row.teacher)))
    .map((row) => ({
      teacherId: String(row.teacher),
      name: teacherName.get(String(row.teacher)),
      designation: row.designation || "",
      schoolId: String(row.school),
      schoolName: schoolName.get(String(row.school)),
    }))
    .sort((a, b) => a.schoolName.localeCompare(b.schoolName) || a.name.localeCompare(b.name));
}

/** True when the teacher is ACTIVE now at that school and the school is live. */
export async function teacherCanVerifyAt(teacherId, schoolId) {
  if (!teacherId || !schoolId) return false;
  const [membership, school] = await Promise.all([
    TeacherMembership.exists({ teacher: teacherId, school: schoolId, status: "ACTIVE" }),
    User.exists({ _id: schoolId, role: "SCHOOL_ADMIN", status: { $in: LIVE_SCHOOL_STATUSES } }),
  ]);
  return Boolean(membership && school);
}

/** Tell a student their entry was verified or declined. */
export const notifyStudentOfDecision = (student, entry, { verified, byName }) => tellStudent(student, {
  title: verified ? "Portfolio entry verified" : "Portfolio entry not verified",
  message: verified
    ? `${byName} verified "${entry.title}" in your portfolio.`
    : `${byName} could not verify "${entry.title}". Open your portfolio for details.`,
  href: "/student/journey/portfolio",
});

/** One alert in a student's bell, and a push to their devices (`ring: false`: only the bell). Never throws. */
export async function tellStudent(student, { title, message, href }, { ring = true } = {}) {
  try {
    if (!student?._id) return;
    const rows = await UserNotification.insertMany([{
      targetRole: "STUDENT",
      recipientStudent: student._id,
      // None for a student who joined without a school.
      school: student.school || null,
      category: "ACHIEVEMENT",
      title,
      message,
      href,
    }]);
    if (ring) await pushUserNotifications(rows);
  } catch (error) {
    console.error("[portfolioVerification] student notice failed:", error.message);
  }
}
