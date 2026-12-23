import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import TeacherMembership from "@pravyo/db/models/TeacherMembership";
import "@/models/Student";
import "@/models/User";

export const dynamic = "force-dynamic";

/**
 * GET — portfolio entries students asked this teacher to verify, at every
 * school where the teacher works now (a request to a school they left is not
 * theirs to answer any more).
 */
export const GET = defineRoute({ roles: ["TEACHER"], errorMessage: "Failed to load requests" }, async ({ session }) => {
  const schools = await TeacherMembership.distinct("school", { teacher: session.user.id, status: "ACTIVE" });
  const rows = schools.length
    ? await PortfolioEntry.find({
      "verification.teacher": session.user.id,
      "verification.status": "REQUESTED",
      "verification.school": { $in: schools },
      isDeleted: { $ne: true },
    })
      .populate("student", "name grade")
      .populate("verification.school", "schoolName name")
      .sort({ "verification.requestedAt": 1 })
      .limit(200)
      .lean()
    : [];

  return successResponse(200, "Requests loaded", {
    requests: rows.map((row) => ({
      id: String(row._id),
      studentName: row.student?.name || "Student",
      studentGrade: row.student?.grade || "",
      schoolName: row.verification?.school?.schoolName || row.verification?.school?.name || "",
      kind: row.kind,
      customKind: row.customKind || "",
      title: row.title,
      organisation: row.organisation || "",
      description: row.description || "",
      startDate: row.startDate || null,
      endDate: row.endDate || null,
      link: row.link || "",
      requestedAt: row.verification?.requestedAt || null,
    })),
  });
});
