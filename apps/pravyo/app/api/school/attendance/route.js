import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { successResponse } from "@/lib/infrastructure/apiResponse";
import { remindClassTeacher, schoolDay, schoolMonth } from "@/lib/attendance/schoolAttendance";

export const dynamic = "force-dynamic";

/** ?day: every class of one day. ?grade&from&to: one class, one month. */
export const GET = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Could not load attendance" }, async ({ request, session }) => {
  const { day, ...month } = Object.fromEntries(new URL(request.url).searchParams);
  return successResponse(200, "Loaded", day ? await schoolDay(session.user.id, day) : await schoolMonth(session.user.id, month));
});

/** Remind the class teacher of a day that is not saved. */
export const POST = defineRoute({ roles: ["SCHOOL_ADMIN"], errorMessage: "Could not send the reminder" }, async ({ request, session }) => {
  await remindClassTeacher(session.user.id, (await request.json().catch(() => null)) || {});
  return successResponse(200, "Sent", {});
});
