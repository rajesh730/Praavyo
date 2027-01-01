import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { loadAttendance, saveAttendance } from "@/lib/attendance/dailyAttendance";

export const GET = defineRoute({ roles: ["TEACHER"] }, async ({ session, request }) => {
  const query = new URL(request.url).searchParams;
  return successResponse(200, "Attendance loaded", await loadAttendance(session, query.get("grade"), query.get("day")));
});
export const POST = defineRoute({ roles: ["TEACHER"] }, async ({ session, request }) => {
  const body = await request.json().catch(() => null);
  return successResponse(200, "Attendance saved", { revision: await saveAttendance(session, body) });
});
