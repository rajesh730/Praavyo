import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth/authOptions";
import { errorResponse } from "@/lib/infrastructure/apiResponse";
import { NO_SCHOOL_STATUSES } from "@pravyo/db/studentStatus";

/**
 * `allowStartingPassword`: only the route that changes the password sets it.
 * Every other route refuses an organiser who has not chosen their own yet.
 */
export async function requireApiSession(allowedRoles = [], { allowStartingPassword = false } = {}) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id || !session.user.role) {
    return {
      error: errorResponse(401, "Authentication required", "UNAUTHORIZED"),
    };
  }

  if (
    allowedRoles.length > 0 &&
    !allowedRoles.includes(session.user.role)
  ) {
    return {
      error: errorResponse(403, "Forbidden", "FORBIDDEN"),
    };
  }

  if (session.user.mustChangePassword && !allowStartingPassword) {
    return {
      error: errorResponse(403, "Choose your own password first", "PASSWORD_CHANGE_REQUIRED"),
    };
  }

  return { session };
}

/**
 * The only runtime authority allowed to create student or teacher identities.
 *
 * A student, parent, teacher, organiser, or public visitor may interact with
 * existing records, but cannot create an institutional identity. The school
 * account must also still be approved or subscribed; a stale session from a
 * school that has been suspended must not keep provisioning accounts.
 */
export async function requireInstitutionRegistrationSession(existingSession = null) {
  const result = existingSession
    ? { session: existingSession }
    : await requireApiSession(["SCHOOL_ADMIN"]);
  if (result.error) return result;

  if (result.session?.user?.role !== "SCHOOL_ADMIN") {
    return {
      error: errorResponse(
        403,
        "Only an institution administrator can register students or teachers.",
        "FORBIDDEN"
      ),
    };
  }

  const status = String(result.session?.user?.status || "").toUpperCase();
  if (!["APPROVED", "SUBSCRIBED"].includes(status)) {
    return {
      error: errorResponse(
        403,
        "Only an approved or subscribed institution can register students or teachers.",
        "INSTITUTION_REGISTRATION_UNAVAILABLE"
      ),
    };
  }

  return result;
}

export function getSessionSchoolId(session) {
  if (!session?.user) return null;
  if (session.user.role === "SCHOOL_ADMIN") return session.user.id;
  return session.user.schoolId || null;
}

export function sameId(left, right) {
  return Boolean(left && right && String(left) === String(right));
}

export function isActiveStudentQuery(extra = {}) {
  return {
    ...extra,
    isDeleted: { $ne: true },
    // Students who left (INACTIVE), moved to a school outside Praavyo, or have
    // no school connected.
    status: { $nin: ["INACTIVE", "TRANSFERRED_OUT", ...NO_SCHOOL_STATUSES] },
  };
}

export function canManageEventRecord(session, event) {
  if (!session?.user || !event) return false;

  if (session.user.role === "SUPER_ADMIN") return true;

  if (session.user.role === "ORGANIZER") {
    return event.eventScope === "PLATFORM" &&
      event.ownerType === "ORGANIZER" &&
      sameId(event.ownerId || event.createdBy, session.user.id);
  }

  const schoolId = getSessionSchoolId(session);
  const eventSchoolId = event.school?._id || event.school || null;

  if (!schoolId || !eventSchoolId || !sameId(schoolId, eventSchoolId)) {
    return false;
  }

  if (session.user.role === "SCHOOL_ADMIN") {
    return event.eventScope === "SCHOOL";
  }

  if (session.user.role === "TEACHER") {
    const isCreator = sameId(event.createdBy, session.user.id);
    const isAssignedMentor = (event.assignedMentors || []).some((mentor) =>
      sameId(mentor?._id || mentor, session.user.id)
    );

    return event.eventScope === "SCHOOL" && (isCreator || isAssignedMentor);
  }

  return false;
}
