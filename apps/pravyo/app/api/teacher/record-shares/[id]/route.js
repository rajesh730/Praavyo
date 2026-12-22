import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import TeacherRecordShare from "@pravyo/db/models/TeacherRecordShare";

export const DELETE = defineRoute({ roles: ["TEACHER"], errorMessage: "Failed to revoke the share" }, async ({ session, params }) => {
  if (!mongoose.Types.ObjectId.isValid(params.id)) throw new APIError("Share not found", 404, "NOT_FOUND");
  const result = await TeacherRecordShare.updateOne(
    { _id: params.id, teacher: session.user.id, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
  if (!result.modifiedCount) throw new APIError("Share not found", 404, "NOT_FOUND");
  return successResponse(200, "Share link revoked", { id: params.id });
});
