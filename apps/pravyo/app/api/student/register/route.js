import { after } from "next/server";
import connectDB from "@/lib/infrastructure/db";
import { errorResponse, internalServerError, successResponse, validationError } from "@/lib/infrastructure/apiResponse";
import { applyRateLimit } from "@/lib/auth/rateLimit";
import { notifyAdminsOfStudent } from "@/lib/notifications/adminNotifications";
import { emailTraining } from "@/lib/freeTraining/emailTraining";
import { sendStudentWelcomeEmail } from "@/lib/infrastructure/emailService";
import { createIndependentStudent, isEmailTaken, isSelfSignupOpen, parseSelfSignup } from "@/lib/students/independentStudents";
import { recordActivity } from "@pravyo/db/platformTracking";

export const dynamic = "force-dynamic";

const EMAIL_TAKEN = "This email already has a Praavyo account. Sign in, or use another email.";

/** GET: whether students may join without a school right now. */
export async function GET() {
  try {
    await connectDB();
    return successResponse(200, "Loaded", { open: await isSelfSignupOpen() });
  } catch (error) {
    console.error("GET /api/student/register error:", error);
    return internalServerError("Could not check sign-up");
  }
}

/**
 * POST: a student joins without a school. The email is compulsory; the parent's
 * phone may wait until they join an event or go public (owner, 2026-12-26).
 * The account reaches only its own records.
 */
export async function POST(request) {
  try {
    const ip = String(request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
    // A school computer room shares one address, so the limit is generous.
    const rate = await applyRateLimit({ key: `student-register:${ip}`, windowMs: 60 * 60 * 1000, max: 40 });
    if (!rate.ok) return errorResponse(429, `Too many attempts. Try again in ${rate.retryAfter}s.`, "RATE_LIMITED");

    await connectDB();
    if (!(await isSelfSignupOpen())) {
      return errorResponse(403, "Joining without a school is not open yet.", "SIGNUP_CLOSED");
    }

    const { value, error } = parseSelfSignup(await request.json().catch(() => null));
    if (error) return validationError(error);
    if (await isEmailTaken(value.email)) return errorResponse(409, EMAIL_TAKEN, "ALREADY_EXISTS");

    const student = await createIndependentStudent(value);
    await recordActivity({
      action: "STUDENT_JOINED",
      actor: { id: student._id, role: "STUDENT", name: student.name },
      target: { type: "Student", id: student._id, name: student.name },
      summary: `${student.name} joined as an independent student`,
      details: { grade: student.grade },
      req: request,
    });
    // Sent after the answer, so a slow mail server never holds up joining.
    after(() => Promise.all([
      sendStudentWelcomeEmail(student.email, { name: student.name }).then(() => emailTraining([{ email: student.email }])),
      notifyAdminsOfStudent({ id: student._id, name: student.name, grade: student.grade }),
    ]));
    return successResponse(201, "Your account is ready", { platformStudentId: student.platformStudentId });
  } catch (error) {
    // Two copies of the same form at once: the database keeps the first.
    if (error?.code === 11000) return errorResponse(409, EMAIL_TAKEN, "ALREADY_EXISTS");
    console.error("POST /api/student/register error:", error);
    return internalServerError("Your account could not be created. Try again.");
  }
}
