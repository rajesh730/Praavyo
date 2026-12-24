import mongoose from "mongoose";
import User from "@/models/User";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import { ORGANIZER_CARD_FIELDS, organizerCard } from "@/lib/talent/organizerBranding";

export const dynamic = "force-dynamic";

/** GET: an organisation's details, for the schools it invites and Praavyo. */
export const GET = defineRoute({ roles: ["SCHOOL_ADMIN", "SUPER_ADMIN"], errorMessage: "Failed to load the organisation" }, async ({ params }) => {
  const user = mongoose.isValidObjectId(params.id) && (await User.findOne({ _id: params.id, role: "ORGANIZER" }).select(ORGANIZER_CARD_FIELDS).lean());
  if (!user) throw new APIError("Organisation not found", 404, "NOT_FOUND");
  return successResponse(200, "Loaded", { organizer: organizerCard(user) });
});
