import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import { applyRateLimit } from "@/lib/auth/rateLimit";
import Student from "@/models/Student";
import User from "@/models/User";
import { parentPhoneOf } from "@/lib/students/independentStudents";

export const dynamic = "force-dynamic";

/**
 * GET: the parent's phone of a student without a school whose profile is
 * public. Only for approved organisers and Praavyo: printed on the open page,
 * anyone could collect families' numbers.
 */
export const GET = defineRoute({ roles: ["ORGANIZER", "SUPER_ADMIN"], errorMessage: "Failed to load the phone number" }, async ({ params, session }) => {
  const { id: userId, role } = session.user;
  if (role === "ORGANIZER" && !(await User.exists({ _id: userId, role: "ORGANIZER", status: { $in: ["APPROVED", "SUBSCRIBED"] } }))) {
    throw new APIError("Your organiser account is not approved.", 403, "FORBIDDEN");
  }
  const limit = await applyRateLimit({ key: `parent-contact:${userId}`, windowMs: 24 * 60 * 60 * 1000, max: 50 });
  if (!limit.ok) throw new APIError("You have opened many numbers today. Try again tomorrow.", 429, "RATE_LIMITED");

  const student = mongoose.Types.ObjectId.isValid(params.id) && (await Student.findOne({
    _id: params.id,
    status: "INDEPENDENT",
    "publicProfile.visibility": "PUBLIC",
    isDeleted: { $ne: true },
  }).select("parentContactNumber").lean());
  const parentPhone = parentPhoneOf(student);
  if (!parentPhone) throw new APIError("There is no number to show.", 404, "NOT_FOUND");
  return successResponse(200, "Loaded", { parentPhone });
});
