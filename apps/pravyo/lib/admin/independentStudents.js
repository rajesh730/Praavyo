import mongoose from "mongoose";
import { parentPhoneOf } from "@/lib/students/independentStudents";
import Student from "@/models/Student";
import ParticipationRequest from "@/models/ParticipationRequest";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import "@/models/Event";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import PlatformActivity from "@pravyo/db/models/PlatformActivity";
import SignInEvent from "@pravyo/db/models/SignInEvent";
import StudentTalentProfile from "@pravyo/db/models/StudentTalentProfile";
import { attachCertificates, listOwnCertificates } from "@/lib/portfolio/portfolioCertificates";
import { portfolioKindLabel } from "@/lib/portfolio/portfolioKinds";
import StudentConnection from "@pravyo/db/models/StudentConnection";
import { actorFrom, recordActivity } from "@pravyo/db/platformTracking";
import { APIError } from "@/lib/infrastructure/apiResponse";
import { applyRateLimit } from "@pravyo/auth/rateLimit";
import { RESET_HOURS, emailedLinks, issueNewPassword } from "@/lib/auth/passwordRecovery";
import { sendNewPasswordEmail } from "@/lib/infrastructure/emailService";
import { printableOrigin, CANONICAL_SITE_URL } from "@/lib/public/siteUrl";
import { ACTIVE_PARTICIPATION_REQUEST_STATUSES } from "@/lib/events/participationPresentation";
import { selfSignupGrade } from "@pravyo/core/independentStudents";
import { totalOf, writingToReadByStudent } from "@/lib/writing/writingToRead";
import { PAGE_SIZE, pageNumber, searchRegex } from "@/lib/admin/trackingQuery";

/** Open to others: on Praavyo, or to everyone. */
const isOpen = (student) => ["PRAAVYO", "PUBLIC"].includes(student.publicProfile?.visibility);

/**
 * Super Admin: students who joined without a school, who to help, and which
 * schools to approach. Design: docs/product/independent-student-accounts.md, 6.
 */

const LISTED = ["INDEPENDENT", "BLOCKED"];
const live = { isDeleted: { $ne: true } };
const exactly = (value) => new RegExp(`^${value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");

export async function listIndependentStudents(params) {
  const filter = { ...live, status: params.get("status") === "BLOCKED" ? "BLOCKED" : "INDEPENDENT" };
  const grade = selfSignupGrade(params.get("grade"));
  if (grade) filter.grade = grade;
  const school = String(params.get("school") || "").trim().slice(0, 160);
  if (school) filter["claimedSchool.name"] = exactly(school);
  const search = searchRegex(params.get("q"));
  if (search) filter.$or = ["name", "email", "platformStudentId", "phone", "parentContactNumber", "claimedSchool.name"].map((field) => ({ [field]: search }));

  const toRead = await writingToReadByStudent();
  if (params.get("writing") === "TO_READ") filter._id = { $in: [...toRead.keys()] };

  const page = pageNumber(params);
  const [rows, total] = await Promise.all([
    Student.find(filter)
      .select("name grade status photoUrl platformStudentId email phone parentContactNumber recoveryEmail recoveryEmailVerifiedAt claimedSchool publicProfile.visibility statusReason createdAt")
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .lean(),
    Student.countDocuments(filter),
  ]);
  return { items: rows.map((row) => ({ ...serialize(row), toRead: toRead.get(String(row._id)) || 0 })), total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

function serialize(row) {
  return {
    id: String(row._id),
    name: row.name || "",
    grade: row.grade || "",
    photoUrl: row.photoUrl || "",
    status: row.status,
    platformStudentId: row.platformStudentId || "",
    email: row.email || "",
    phone: row.phone || "",
    parentPhone: parentPhoneOf(row),
    emailConfirmed: Boolean(row.recoveryEmail && row.recoveryEmailVerifiedAt),
    schoolName: row.claimedSchool?.name || "",
    profilePublic: isOpen(row),
    blockReason: row.status === "BLOCKED" ? row.statusReason || "" : "",
    joinedAt: row.createdAt,
  };
}

const mediaUrl = (asset) => `/api/media/r2/${asset}`;
const RECENT = 30;

/** Every picture of the student Praavyo may see, the profile photo first. */
function picturesOf(student, covers, portfolio) {
  const request = student.photoRequest;
  return [
    student.photoUrl && { url: student.photoUrl, label: "Profile photo" },
    request?.asset && { url: mediaUrl(request.asset), label: "New profile photo", assetId: String(request.asset), state: request.status, reason: request.reason || "" },
    ...covers.map((row) => ({ url: row.coverImage.url, label: row.title, from: "Writing" })),
    ...portfolio.flatMap((entry) => (entry.media || []).map((asset) => ({ url: mediaUrl(asset), label: entry.title, from: "Portfolio" }))),
  ].filter(Boolean);
}

/** What the student did, and what Praavyo did for them, newest first. */
function recentActivity(signIns, actions) {
  return [
    ...signIns.map((row) => ({ id: String(row._id), what: row.success ? "Signed in" : "Sign-in failed", about: (row.success ? row.device : row.failureReason) || "", failed: !row.success, at: row.createdAt })),
    ...actions.map((row) => ({ id: String(row._id), what: row.summary, about: row.actor?.role === "SUPER_ADMIN" ? "Praavyo" : "", failed: false, at: row.createdAt })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, RECENT);
}

/**
 * One student's page. What the student keeps private (writing, and the
 * portfolio of a private profile, with their pictures) is never sent.
 */
export async function independentStudentDetails(id) {
  const student = mongoose.isValidObjectId(id) && (await Student.findOne({ _id: id, ...live, status: { $in: LISTED } })
    .select("name grade status photoUrl platformStudentId email phone parentContactNumber recoveryEmail recoveryEmailVerifiedAt claimedSchool publicProfile photoRequest statusReason createdAt")
    .lean());
  if (!student) throw new APIError("Student not found. A school may have connected this student.", 404, "NOT_FOUND");
  const own = { student: student._id, isDeleted: { $ne: true } };
  const profilePublic = isOpen(student);
  const publicWriting = { authorStudent: student._id, school: null, status: "APPROVED", isDeleted: { $ne: true } };
  const [entries, certificates, writing, covers, portfolio, talents, signIn, signIns, actions] = await Promise.all([
    ParticipationRequest.find({ student: student._id }).select("event status requestedAt").populate("event", "title date").sort({ requestedAt: -1 }).lean(),
    listOwnCertificates({ student: student._id }),
    SchoolMagazineArticle.countDocuments(publicWriting),
    SchoolMagazineArticle.find({ ...publicWriting, "coverImage.url": { $gt: "" } }).select("title coverImage.url").sort({ submittedAt: -1 }).lean(),
    profilePublic ? PortfolioEntry.find(own).sort({ startDate: -1, createdAt: -1 }).lean().then(attachCertificates) : [],
    StudentTalentProfile.findOne({ student: student._id }).select("categories").lean(),
    SignInEvent.findOne({ accountId: student._id, success: true }).sort({ createdAt: -1 }).select("createdAt").lean(),
    SignInEvent.find({ accountId: student._id }).sort({ createdAt: -1 }).limit(RECENT).select("success device failureReason createdAt").lean(),
    PlatformActivity.find({ $or: [{ "actor.id": student._id }, { "target.id": student._id }] }).sort({ createdAt: -1 }).limit(RECENT).select("summary actor.role createdAt").lean(),
  ]);
  return {
    ...serialize(student),
    // Sent before photos stopped needing approval; Praavyo can still decide it here.
    newPhoto: student.status === "INDEPENDENT" && student.photoRequest?.status === "PENDING",
    headline: student.publicProfile?.headline || "",
    bio: student.publicProfile?.bio || "",
    talents: (talents?.categories || []).map((row) => row.item),
    lastSignInAt: signIn?.createdAt || null,
    photos: picturesOf(student, covers, portfolio),
    activity: recentActivity(signIns, actions),
    events: entries.filter((entry) => entry.event).map((entry) => ({
      id: String(entry._id),
      eventId: String(entry.event._id),
      title: entry.event.title,
      date: entry.event.date || null,
      status: entry.status,
    })),
    certificates: certificates.map(({ id: certificateId, title, organisation, date, url }) => ({ id: certificateId, title, organisation, date, url })),
    writingCount: writing,
    portfolio: portfolio.map((entry) => ({
      id: String(entry._id),
      kind: portfolioKindLabel(entry),
      title: entry.title,
      organisation: entry.organisation || "",
      description: entry.description || "",
      date: entry.startDate || null,
      skills: entry.skills || [],
      link: entry.link || "",
      videoUrl: entry.videoUrl || "",
      verified: entry.verification?.status === "VERIFIED",
    })),
  };
}

/** Totals, and how many students typed each school name. */
export async function independentStudentSummary() {
  const [toRead, students, blocked, joinedEvent, connected, schools] = await Promise.all([
    writingToReadByStudent(),
    Student.countDocuments({ ...live, status: "INDEPENDENT" }),
    Student.countDocuments({ ...live, status: "BLOCKED" }),
    ParticipationRequest.distinct("student", { school: null, status: { $in: ACTIVE_PARTICIPATION_REQUEST_STATUSES } }),
    StudentConnection.countDocuments({}),
    Student.aggregate([
      { $match: { ...live, status: "INDEPENDENT", "claimedSchool.name": { $gt: "" } } },
      {
        $group: {
          _id: { $toLower: "$claimedSchool.name" },
          name: { $first: "$claimedSchool.name" },
          students: { $sum: 1 },
          onPraavyo: { $max: { $cond: [{ $ifNull: ["$claimedSchool.school", false] }, 1, 0] } },
        },
      },
      { $sort: { students: -1, _id: 1 } },
      { $limit: 100 },
    ]),
  ]);
  return {
    toRead: totalOf(toRead),
    students,
    blocked,
    joinedEvent: joinedEvent.length,
    connected,
    schools: schools.map((row) => ({ name: row.name, students: row.students, onPraavyo: row.onPraavyo === 1 })),
  };
}

const changed = () => new APIError("This account changed. Refresh the list.", 409, "CHANGED");

export async function actOnIndependentStudent({ id, body, session, request }) {
  if (!mongoose.isValidObjectId(id)) throw new APIError("Student not found", 404, "NOT_FOUND");
  const student = await Student.findOne({ _id: id, ...live, status: { $in: LISTED } }).select("name email status").lean();
  if (!student) throw new APIError("Student not found", 404, "NOT_FOUND");
  const log = (action, summary) =>
    recordActivity({ action, actor: actorFrom(session), target: { type: "Student", id: student._id, name: student.name }, summary, req: request });

  if (body?.action === "BLOCK" || body?.action === "UNBLOCK") {
    const block = body.action === "BLOCK";
    const reason = typeof body.reason === "string" ? body.reason.replace(/\s+/g, " ").trim().slice(0, 300) : "";
    if (block && reason.length < 3) throw new APIError("Write why this account is blocked", 400, "VALIDATION_ERROR");
    const result = await Student.updateOne(
      { _id: student._id, status: block ? "INDEPENDENT" : "BLOCKED" },
      {
        $set: { status: block ? "BLOCKED" : "INDEPENDENT", statusReason: reason || null, statusChangedAt: new Date(), statusChangedBy: session.user.id },
        // Blocking signs them out everywhere.
        ...(block ? { $inc: { authVersion: 1 } } : {}),
      }
    );
    if (!result.modifiedCount) throw changed();
    await log(block ? "STUDENT_BLOCKED" : "STUDENT_UNBLOCKED", block ? `Blocked ${student.name}: ${reason}` : `Unblocked ${student.name}`);
    return block ? `${student.name} is blocked.` : `${student.name} can sign in again.`;
  }

  if (body?.action === "SEND_PASSWORD_LINK") {
    if (student.status !== "INDEPENDENT") throw new APIError("Unblock this student first.", 409, "BLOCKED");
    if (!student.email) throw new APIError("This student has no email.", 400, "NO_EMAIL");
    const limit = await applyRateLimit({ key: `admin-reset:${student._id}`, windowMs: 60 * 60 * 1000, max: 3 });
    if (!limit.ok) throw new APIError("Three emails were sent in the last hour. Try again later.", 429, "RATE_LIMITED");
    const { password, token } = await issueNewPassword({ accountType: "STUDENT", id: student._id });
    const origin = printableOrigin(process.env.NEXTAUTH_URL || CANONICAL_SITE_URL);
    const sent = await sendNewPasswordEmail({
      to: student.email,
      name: student.name,
      signInId: student.email,
      password,
      ...emailedLinks(origin, token),
      hours: RESET_HOURS,
    });
    if (!sent?.success) throw new APIError("The email could not be sent. Try again later.", 502, "EMAIL_FAILED");
    await log("STUDENT_PASSWORD_LINK", `Emailed ${student.name} a new password`);
    return `A new password was sent to ${student.email}.`;
  }
  throw new APIError("Choose what to do", 400, "VALIDATION_ERROR");
}
