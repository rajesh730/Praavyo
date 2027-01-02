import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import { applyRateLimit } from "@/lib/auth/rateLimit";
import Student from "@/models/Student";
import User from "@/models/User";
import { DEFAULT_ORGANIZER_PASSWORD } from "@/lib/auth/passwordGenerator";
import { parentPhoneOf } from "@/lib/students/independentStudents";

export const dynamic = "force-dynamic";

/**
 * GET: the parent's phone of a student without a school whose profile is
 * open on Praavyo. Only for approved organisers and Praavyo: printed on the open page,
 * anyone could collect families' numbers. Not while only Praavyo's default
 * opened the profile: the student has to say first who can see it.
 */
export const GET = defineRoute({ roles: ["ORGANIZER", "SUPER_ADMIN"], errorMessage: "Failed to load the phone number" }, async ({ params, session }) => {
  const { id: userId, role } = session.user;
  if (role === "ORGANIZER") {
    const organizer = await User.findOne({ _id: userId, role: "ORGANIZER", status: { $in: ["APPROVED", "SUBSCRIBED"] } }).select("password").lean();
    if (!organizer) throw new APIError("Your organiser account is not approved.", 403, "FORBIDDEN");
    // Someone still signed in from before the starting password was refused.
    if (await bcrypt.compare(DEFAULT_ORGANIZER_PASSWORD, organizer.password || "")) {
      throw new APIError("Choose your own password in Settings first.", 403, "PASSWORD_CHANGE_REQUIRED");
    }
  }
  const limit = await applyRateLimit({ key: `parent-contact:${userId}`, windowMs: 24 * 60 * 60 * 1000, max: 50 });
  if (!limit.ok) throw new APIError("You have opened many numbers today. Try again tomorrow.", 429, "RATE_LIMITED");

  const student = mongoose.Types.ObjectId.isValid(params.id) && (await Student.findOne({
    _id: params.id,
    status: "INDEPENDENT",
    "publicProfile.visibility": { $in: ["PRAAVYO", "PUBLIC"] },
    "publicProfile.openByDefault": { $ne: true },
    isDeleted: { $ne: true },
  }).select("parentContactNumber").lean());
  const parentPhone = parentPhoneOf(student);
  if (!parentPhone) throw new APIError("This student has not shared a parent's number. Write to info@praavyo.com and we will help you.", 404, "NOT_FOUND");
  return successResponse(200, "Loaded", { parentPhone });
});
