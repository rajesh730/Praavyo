import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import Student from "@/models/Student";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";
import { cancelConnectCode, connectCodeStatus, issueConnectCode } from "@/lib/students/schoolConnection";
import { isIndependentStudentStatus } from "@pravyo/db/studentStatus";

export const dynamic = "force-dynamic";

async function independentId(session) {
  const student = await Student.findOne(buildOwnRecordsLookupForSession(session)).select("status").lean();
  if (!student) throw new APIError("Student account not found", 404, "NOT_FOUND");
  if (!isIndependentStudentStatus(student.status)) {
    throw new APIError("Your account is already connected to a school.", 403, "SCHOOL_MANAGED");
  }
  return student._id;
}

/** GET: whether a code is waiting, never the code itself. */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Failed to load" }, async ({ session }) =>
  successResponse(200, "Loaded", await connectCodeStatus(await independentId(session)))
);

/** POST: a new one-time code. The old one stops working. */
export const POST = defineRoute({ roles: ["STUDENT"], errorMessage: "Failed to make a code" }, async ({ session }) =>
  successResponse(201, "Your code is ready", await issueConnectCode(await independentId(session)))
);

export const DELETE = defineRoute({ roles: ["STUDENT"], errorMessage: "Failed to cancel the code" }, async ({ session }) => {
  await cancelConnectCode(await independentId(session));
  return successResponse(200, "The code no longer works", { expiresAt: null });
});
