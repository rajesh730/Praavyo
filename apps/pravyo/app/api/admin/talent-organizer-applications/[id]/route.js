import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import TalentOrganizerApplication from "@pravyo/db/models/TalentOrganizerApplication";
import User from "@/models/User";
import { sendOrganizerDecisionEmail } from "@/lib/infrastructure/emailService";
import { dropApplicationLogo, publishApplicationLogo } from "@/lib/media/applicationLogo";
import { readSpecialities } from "@/lib/talent/specialities";
import { DEFAULT_ORGANIZER_PASSWORD } from "@/lib/auth/passwordGenerator";

export const dynamic = "force-dynamic";

/** Tell the applicant, and tell the Super Admin whether the email left. */
async function emailApplicant(row, approved, reason = "") {
  const { success } = await sendOrganizerDecisionEmail({ to: row.email, name: row.contactName, organizationName: row.organizationName, approved, reason });
  return success ? `An email was sent to ${row.email}.` : `The email could not be sent. Please call ${row.phone}.`;
}

export const PATCH = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Failed to review organiser application" }, async ({ request, params, session }) => {
  if (!mongoose.Types.ObjectId.isValid(params.id)) throw new APIError("Application not found", 404, "NOT_FOUND");
  const body = await request.json().catch(() => null);
  const decision = String(body?.decision || "").toUpperCase();
  if (!["APPROVE", "DECLINE"].includes(decision)) throw new APIError("Choose approve or decline", 400, "VALIDATION_ERROR");
  const row = await TalentOrganizerApplication.findOne({ _id: params.id, status: "PENDING" });
  if (!row) throw new APIError("Application not found or already reviewed", 404, "NOT_FOUND");
  const note = String(body?.note || "").replace(/\s+/g, " ").trim().slice(0, 500);
  if (decision === "DECLINE") {
    if (note.length < 3) throw new APIError("Write why, so the organisation understands.", 400, "REASON_REQUIRED");
    row.status = "DECLINED"; row.reviewedAt = new Date(); row.reviewedBy = session.user.id; row.reviewNote = note; await row.save();
    if (row.logoAsset) await dropApplicationLogo(row.logoAsset);
    return successResponse(200, `Application declined. ${await emailApplicant(row, false, note)}`, { status: row.status });
  }

  if (await User.exists({ email: row.email })) throw new APIError("A user with this email already exists", 409, "DUPLICATE_EMAIL");
  const password = String(body?.password || DEFAULT_ORGANIZER_PASSWORD);
  if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password)) throw new APIError("Temporary password must be at least 8 characters, a letter, and a number", 400, "VALIDATION_ERROR");
  const organizer = await User.create({ name: row.contactName, email: row.email, phone: row.phone, district: row.district, website: row.website, organizationAbout: row.purpose, organizationSpecialities: readSpecialities((row.interests || []).map(({ item }) => item)), mustChangePassword: true, password: await bcrypt.hash(password, 10), role: "ORGANIZER", status: "APPROVED", organizationName: row.organizationName, organizationType: row.organizationType });
  row.status = "APPROVED"; row.reviewedAt = new Date(); row.reviewedBy = session.user.id; row.reviewNote = note; row.approvedOrganizer = organizer._id; await row.save();
  const logoUrl = row.logoAsset ? await publishApplicationLogo(row.logoAsset, organizer._id) : "";
  if (logoUrl) await User.updateOne({ _id: organizer._id }, { $set: { organizationLogoUrl: logoUrl } });
  const logoNote = row.logoAsset && !logoUrl ? " Their logo could not be copied: ask them to add it in My Profile." : "";
  return successResponse(200, `Approved. ${await emailApplicant(row, true)} Give them the starting password; they choose their own when they sign in.${logoNote}`, { status: row.status, organizer: { id: String(organizer._id), email: organizer.email, organizationName: organizer.organizationName }, credentials: { password } });
});

