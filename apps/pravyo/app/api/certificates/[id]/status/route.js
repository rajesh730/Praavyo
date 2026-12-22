import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import Achievement from "@/models/Achievement";
import AuditLog from "@/models/AuditLog";
import "@/models/Event";
import "@/models/Training";
import { canManageCertificate, reissueCertificate, revokeCertificate } from "@/lib/events/certificateRevocation";

export const dynamic = "force-dynamic";

/**
 * POST — { action: "revoke" | "reissue", reason } on one certificate.
 * Revoking stops it verifying at once; reissuing gives the corrected
 * certificate a new code and retires the old one (lib/certificateRevocation).
 * A reason is required: it is shown on /verify for a revoked code and kept in
 * the audit log.
 */
export const POST = defineRoute(
  { roles: ["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER", "ORGANIZER"], errorMessage: "Could not update the certificate" },
  async ({ request, session, params }) => {
    if (!mongoose.Types.ObjectId.isValid(params.id)) throw new APIError("Certificate not found", 404, "NOT_FOUND");
    const body = (await request.json().catch(() => null)) || {};
    const action = String(body.action || "").toLowerCase();
    const reason = String(body.reason || "").replace(/\s+/g, " ").trim().slice(0, 300);
    if (!["revoke", "reissue"].includes(action)) throw new APIError("Choose revoke or reissue", 400, "VALIDATION_ERROR");
    if (reason.length < 3) throw new APIError("Write a short reason", 400, "VALIDATION_ERROR");

    const achievement = await Achievement.findById(params.id).populate("event").populate("training", "ownerType organizer");
    if (!achievement) throw new APIError("Certificate not found", 404, "NOT_FOUND");
    if (!canManageCertificate(session, achievement)) throw new APIError("You cannot change this certificate", 403, "FORBIDDEN");

    const before = { code: achievement.certificateCode, state: achievement.certificateState };
    try {
      if (action === "revoke") await revokeCertificate(achievement, { reason, actor: session.user });
      else await reissueCertificate(achievement, { reason, actor: session.user });
    } catch (error) {
      if (error.status) throw new APIError(error.message, error.status, "INVALID_STATE");
      throw error;
    }

    await AuditLog.create({
      entityType: "Achievement",
      entityId: achievement._id,
      action: action === "revoke" ? "CERTIFICATE_REVOKED" : "CERTIFICATE_REISSUED",
      performedBy: session.user.id,
      role: session.user.role,
      reason,
      before,
      after: { code: achievement.certificateCode, state: achievement.certificateState },
    }).catch((error) => console.error("[certificates] audit failed:", error.message));

    return successResponse(200, action === "revoke" ? "Certificate revoked" : `Certificate reissued with code ${achievement.certificateCode}`, {
      id: String(achievement._id),
      certificateCode: achievement.certificateCode,
      certificateState: achievement.certificateState,
      certificateIssuedAt: achievement.certificateIssuedAt,
      certificateRevokedAt: achievement.certificateRevokedAt,
    });
  }
);
