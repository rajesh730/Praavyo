import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse, APIError } from "@/lib/infrastructure/apiResponse";
import User from "@/models/User";
import { DEFAULT_ORGANIZER_PASSWORD } from "@/lib/auth/passwordGenerator";

export const POST = defineRoute(
  { roles: ["SUPER_ADMIN"], errorMessage: "Failed to reset organiser password" },
  async ({ params }) => {
    if (!mongoose.Types.ObjectId.isValid(params.id)) {
      throw new APIError("Organiser account not found", 404, "NOT_FOUND");
    }

    const password = await bcrypt.hash(DEFAULT_ORGANIZER_PASSWORD, 10);
    const organizer = await User.findOneAndUpdate(
      { _id: params.id, role: "ORGANIZER" },
      { $set: { password, mustChangePassword: true }, $inc: { authVersion: 1 } },
      { new: true, projection: "name email organizationName authVersion" },
    ).lean();

    if (!organizer) throw new APIError("Organiser account not found", 404, "NOT_FOUND");

    return successResponse(200, "Organiser password reset", {
      organizer: {
        id: String(organizer._id),
        name: organizer.name || "",
        email: organizer.email,
        organizationName: organizer.organizationName || "",
      },
      credentials: { password: DEFAULT_ORGANIZER_PASSWORD },
    });
  },
);
