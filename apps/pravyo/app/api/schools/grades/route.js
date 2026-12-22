import connectDB from "@/lib/infrastructure/db";
import SchoolConfig from "@/models/SchoolConfig";
import User from "@/models/User";
import { successResponse, errorResponse } from "@/lib/infrastructure/apiResponse";
import { requireApiSession } from "@/lib/auth/authz";
import { gradesFromRecords } from "@/lib/academics/schoolGradeConfig";

export async function GET(req) {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;

    if (!session || session.user.role !== "SCHOOL_ADMIN") {
      return errorResponse(401, "Unauthorized - School Admin access required");
    }

    const schoolId = session.user.id;

    await connectDB();

    const [school, schoolConfig] = await Promise.all([
      User.findById(schoolId).select("schoolConfig"),
      SchoolConfig.findOne({ school: schoolId }),
    ]);

    const grades = await gradesFromRecords(school, schoolConfig);

    return successResponse(200, "Grades fetched successfully", {
      grades,
    });
  } catch (error) {
    console.error("Error fetching grades:", error);
    return errorResponse(500, error.message || "Failed to fetch grades");
  }
}
