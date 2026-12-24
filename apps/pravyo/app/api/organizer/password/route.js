import bcrypt from "bcryptjs";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import User from "@/models/User";
import { DEFAULT_ORGANIZER_PASSWORD } from "@/lib/auth/passwordGenerator";

function isStrongPassword(value) {
  return /^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(String(value || ""));
}

export const POST = defineRoute(
  { roles: ["ORGANIZER"], allowStartingPassword: true, errorMessage: "Failed to change organiser password" },
  async ({ request, session }) => {
    const body = await request.json().catch(() => ({}));
    const currentPassword = String(body?.currentPassword || "");
    const newPassword = String(body?.newPassword || "");

    if (!currentPassword || !newPassword) {
      throw new APIError(
        "Enter your current password and a new one",
        400,
        "VALIDATION_ERROR",
      );
    }
    if (!isStrongPassword(newPassword)) {
      throw new APIError(
        "New password must be at least 8 characters and include a letter and a number",
        400,
        "VALIDATION_ERROR",
      );
    }

    if (newPassword === DEFAULT_ORGANIZER_PASSWORD) {
      throw new APIError("Choose a password other than the starting password", 400, "VALIDATION_ERROR");
    }

    const organizer = await User.findOne({
      _id: session.user.id,
      role: "ORGANIZER",
    }).select("password authVersion");
    if (!organizer) throw new APIError("Organiser account not found", 404, "NOT_FOUND");

    if (!organizer.password || !(await bcrypt.compare(currentPassword, organizer.password))) {
      throw new APIError("Your current password is incorrect", 400, "VALIDATION_ERROR");
    }
    if (await bcrypt.compare(newPassword, organizer.password)) {
      throw new APIError("Choose a password different from your current one", 400, "VALIDATION_ERROR");
    }

    organizer.password = await bcrypt.hash(newPassword, 10);
    organizer.mustChangePassword = undefined;
    organizer.authVersion = (organizer.authVersion || 0) + 1;
    await organizer.save();

    return successResponse(200, "Password changed. Sign in again with your new password.");
  },
);
