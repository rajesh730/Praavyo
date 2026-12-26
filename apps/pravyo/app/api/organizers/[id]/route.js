import mongoose from "mongoose";
import User from "@/models/User";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import { ORGANIZER_CARD_FIELDS, organizerCard, organizerCardForStudents } from "@/lib/talent/organizerBranding";

export const dynamic = "force-dynamic";

/** GET: an organisation's details, for the schools it invites and Praavyo. A student gets them without a person to call. */
export const GET = defineRoute({ roles: ["SCHOOL_ADMIN", "SUPER_ADMIN", "STUDENT"], errorMessage: "Failed to load the organisation" }, async ({ params, session }) => {
  const user = mongoose.isValidObjectId(params.id) && (await User.findOne({ _id: params.id, role: "ORGANIZER" }).select(ORGANIZER_CARD_FIELDS).lean());
  if (!user) throw new APIError("Organisation not found", 404, "NOT_FOUND");
  return successResponse(200, "Loaded", { organizer: (session.user.role === "STUDENT" ? organizerCardForStudents : organizerCard)(user) });
});
