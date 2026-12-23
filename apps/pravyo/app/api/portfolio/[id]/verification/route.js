import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import { applyRateLimit } from "@pravyo/auth/rateLimit";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
// Models used by populate().
import "@/models/Teacher";
import "@/models/User";
import { resolvePortfolioOwner, serializePortfolioEntry } from "@/lib/portfolio/portfolio";
import {
  ISSUER_LINK_DAYS,
  createIssuerToken,
  isValidIssuerEmail,
  schoolsOfStudent,
  teacherCanVerifyAt,
} from "@/lib/portfolio/portfolioVerification";
import { notifyTeachers } from "@/lib/notifications/teacherNotifications";
import { sendPortfolioVerificationEmail } from "@/lib/infrastructure/emailService";
import { printableOrigin, CANONICAL_SITE_URL } from "@/lib/public/siteUrl";

export const dynamic = "force-dynamic";

const ROLES = ["STUDENT", "TEACHER"];
const DAY_MS = 24 * 60 * 60 * 1000;

async function findOwnEntry(owner, id) {
  if (!mongoose.Types.ObjectId.isValid(id)) throw new APIError("Entry not found", 404, "NOT_FOUND");
  const entry = await PortfolioEntry.findOne({ _id: id, ...owner.filter, isDeleted: { $ne: true } });
  if (!entry) throw new APIError("Entry not found", 404, "NOT_FOUND");
  return entry;
}

async function respond(entry, message) {
  await entry.populate([
    { path: "verification.teacher", select: "name" },
    { path: "verification.school", select: "schoolName name" },
  ]);
  return successResponse(200, message, { entry: serializePortfolioEntry(entry.toObject()) });
}

const describe = (entry) => [entry.organisation, entry.description].filter(Boolean).join(" · ").slice(0, 400);

/**
 * POST — ask for verification. Body:
 *   { method: "TEACHER", teacherId, schoolId }   students only
 *   { method: "ISSUER_EMAIL", email, name }      students and teachers
 * A new request replaces a pending one. A verified entry must be edited
 * before it can be sent again.
 */
export const POST = defineRoute({ roles: ROLES, errorMessage: "Failed to send the request" }, async ({ request, session, params }) => {
  const owner = await resolvePortfolioOwner(session);
  const entry = await findOwnEntry(owner, params.id);
  if (entry.certificate || entry.verification?.status === "VERIFIED") {
    throw new APIError("This entry is already verified", 400, "ALREADY_VERIFIED");
  }

  // Requests reach other people's bells and inboxes: keep them few.
  const limit = await applyRateLimit({ key: `portfolio-verify:${owner.ownerType}:${String(owner.filter.student || owner.filter.teacher)}`, windowMs: DAY_MS, max: 20 });
  if (!limit.ok) throw new APIError("You have sent many requests today. Try again tomorrow.", 429, "RATE_LIMITED");

  const body = (await request.json().catch(() => null)) || {};
  const method = String(body.method || "").toUpperCase();
  const now = new Date();

  if (method === "TEACHER") {
    if (owner.ownerType !== "STUDENT") throw new APIError("Ask the organisation by email instead", 400, "VALIDATION_ERROR");
    const teacherId = String(body.teacherId || "");
    const schoolId = String(body.schoolId || "");
    if (!mongoose.Types.ObjectId.isValid(teacherId) || !mongoose.Types.ObjectId.isValid(schoolId)) {
      throw new APIError("Choose a teacher", 400, "VALIDATION_ERROR");
    }
    // Only a teacher working now at a school the student studied at.
    if (!schoolsOfStudent(owner.student).includes(schoolId) || !(await teacherCanVerifyAt(teacherId, schoolId))) {
      throw new APIError("That teacher cannot verify entries for you", 403, "FORBIDDEN");
    }
    entry.verification = { status: "REQUESTED", method: "TEACHER", teacher: teacherId, school: schoolId, requestedAt: now };
    await entry.save();
    await notifyTeachers({
      teacherIds: [teacherId],
      school: schoolId,
      title: "Portfolio verification request",
      message: `${owner.name} asked you to verify "${entry.title}" in their portfolio.`,
      href: "/teacher/verifications",
      category: "ACHIEVEMENT",
      metadata: { portfolioEntryId: String(entry._id) },
    });
    return respond(entry, "Request sent to the teacher");
  }

  if (method === "ISSUER_EMAIL") {
    const email = String(body.email || "").trim().toLowerCase();
    if (!isValidIssuerEmail(email)) throw new APIError("Enter the organisation's email address", 400, "VALIDATION_ERROR");
    const issuerName = String(body.name || "").replace(/\s+/g, " ").trim().slice(0, 120);
    const { token, tokenHash } = createIssuerToken();
    const previous = entry.verification ? entry.verification.toObject?.() || { ...entry.verification } : { status: "NONE" };
    entry.verification = {
      status: "REQUESTED",
      method: "ISSUER_EMAIL",
      issuerEmail: email,
      issuerName,
      tokenHash,
      tokenExpiresAt: new Date(now.getTime() + ISSUER_LINK_DAYS * DAY_MS),
      requestedAt: now,
    };
    await entry.save();

    const origin = printableOrigin(process.env.NEXTAUTH_URL || CANONICAL_SITE_URL);
    const sent = await sendPortfolioVerificationEmail({
      to: email,
      issuerName,
      ownerName: owner.name,
      entryTitle: entry.title,
      entryDetails: describe(entry),
      link: `${origin}/portfolio/verify/${token}`,
      expiresInDays: ISSUER_LINK_DAYS,
    });
    if (!sent?.success) {
      // Nothing was delivered: put the entry back as it was.
      entry.verification = previous;
      await entry.save();
      throw new APIError("The email could not be sent. Check the address and try again later.", 502, "EMAIL_FAILED");
    }
    return respond(entry, `Request emailed to ${email}`);
  }

  throw new APIError("Choose how to verify this entry", 400, "VALIDATION_ERROR");
});

/** DELETE — withdraw a pending request (an emailed link stops working). */
export const DELETE = defineRoute({ roles: ROLES, errorMessage: "Failed to withdraw the request" }, async ({ session, params }) => {
  const owner = await resolvePortfolioOwner(session);
  const entry = await findOwnEntry(owner, params.id);
  if (entry.verification?.status !== "REQUESTED") throw new APIError("There is no pending request", 400, "NOT_PENDING");
  entry.verification = { status: "NONE" };
  await entry.save();
  return respond(entry, "Request withdrawn");
});

