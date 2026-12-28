import { requireApiSession } from "@/lib/auth/authz";
import { leave, register, trainingFor } from "@/lib/freeTraining/seats";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { buildEventStudentLookupForSession } from "@/lib/students/studentIdentity";
import Student from "@/models/Student";

export const dynamic = "force-dynamic";

const studentIdOf = async (session) =>
  (await Student.findOne(buildEventStudentLookupForSession(session)).select("_id").lean())?._id || null;

async function ownStudentId(session) {
  const studentId = await studentIdOf(session);
  if (!studentId) throw new APIError("This training is for students who are in school now.", 403, "NOT_ELIGIBLE");
  return studentId;
}

/** GET: seats left, for anyone; a signed-in student also gets their own place. */
export const GET = defineRoute({ roles: null, errorMessage: "Could not load the training" }, async () => {
  // No session, or not a student's: only how many seats are left.
  const { session } = await requireApiSession(["STUDENT"]);
  return successResponse(200, "Loaded", await trainingFor(session && !session.error ? await studentIdOf(session) : null));
});

export const POST = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not register you. Please try again." }, async ({ session }) =>
  successResponse(200, "Registered", await register(await ownStudentId(session)))
);

export const DELETE = defineRoute({ roles: ["STUDENT"], errorMessage: "Could not give the seat back. Please try again." }, async ({ session }) =>
  successResponse(200, "Your seat was given back", await leave(await ownStudentId(session)))
);
