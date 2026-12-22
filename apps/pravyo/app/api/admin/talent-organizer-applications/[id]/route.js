import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import TalentOrganizerApplication from "@pravyo/db/models/TalentOrganizerApplication";
import User from "@/models/User";
import { DEFAULT_ORGANIZER_PASSWORD } from "@/lib/auth/passwordGenerator";

export const dynamic = "force-dynamic";

export const PATCH = defineRoute({ roles: ["SUPER_ADMIN"], errorMessage: "Failed to review organiser application" }, async ({ request, params, session }) => {
  if (!mongoose.Types.ObjectId.isValid(params.id)) throw new APIError("Application not found", 404, "NOT_FOUND");
  const body = await request.json().catch(() => null);
  const decision = String(body?.decision || "").toUpperCase();
  if (!["APPROVE", "DECLINE"].includes(decision)) throw new APIError("Choose approve or decline", 400, "VALIDATION_ERROR");
  const row = await TalentOrganizerApplication.findOne({ _id: params.id, status: "PENDING" });
  if (!row) throw new APIError("Application not found or already reviewed", 404, "NOT_FOUND");
  const note = String(body?.note || "").replace(/\s+/g, " ").trim().slice(0, 500);
  if (decision === "DECLINE") {
    row.status = "DECLINED"; row.reviewedAt = new Date(); row.reviewedBy = session.user.id; row.reviewNote = note; await row.save();
    return successResponse(200, "Application declined", { status: row.status });
  }

  if (await User.exists({ email: row.email })) throw new APIError("A user with this email already exists", 409, "DUPLICATE_EMAIL");
  const password = String(body?.password || DEFAULT_ORGANIZER_PASSWORD);
  if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(password)) throw new APIError("Temporary password must be at least 8 characters, a letter, and a number", 400, "VALIDATION_ERROR");
  const organizer = await User.create({ name: row.contactName, email: row.email, phone: row.phone, district: row.district, password: await bcrypt.hash(password, 10), role: "ORGANIZER", status: "APPROVED", organizationName: row.organizationName, organizationType: row.organizationType });
  row.status = "APPROVED"; row.reviewedAt = new Date(); row.reviewedBy = session.user.id; row.reviewNote = note; row.approvedOrganizer = organizer._id; await row.save();
  return successResponse(200, password === DEFAULT_ORGANIZER_PASSWORD ? "Application approved. The organiser can sign in with the default password and change it in Settings." : "Application approved and organiser account created", { status: row.status, organizer: { id: String(organizer._id), email: organizer.email, organizationName: organizer.organizationName }, credentials: { password } });
});

