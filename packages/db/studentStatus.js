/**
 * Student status: who is on a school's roster right now.
 *
 *   ACTIVE           on the roster (signs in, in class lists, exams, notices)
 *   SUSPENDED        on the roster but temporarily barred from signing in
 *   INACTIVE         left the school, reason unspecified (legacy "left school")
 *   TRANSFERRED_OUT  moved to a school that is NOT on Praavyo. The school
 *                    recorded the move (Students -> Transfer out); the student
 *                    leaves its roster and control, their history stays.
 *                    A move between two Praavyo schools uses the transfer flow
 *                    instead and keeps the student ACTIVE at the new school.
 *   ALUMNI/GRADUATED finished the school's last grade
 *   INDEPENDENT      joined Praavyo alone; no school is connected yet. A real
 *                    student with a real account, just no school
 *                    (docs/product/independent-student-accounts.md)
 *   MERGED           an independent record that was joined into the record the
 *                    student's school already had. Kept, never signed in to.
 *   BLOCKED          an independent student Super Admin has blocked. Cannot sign
 *                    in or be connected; unblocking makes them INDEPENDENT.
 *
 * Every "is this student still on the roster?" check should use
 * OFF_ROSTER_STATUSES from here, so a new status cannot be missed in one place.
 */
export const STUDENT_STATUSES = ["ACTIVE", "SUSPENDED", "INACTIVE", "TRANSFERRED_OUT", "ALUMNI", "GRADUATED", "INDEPENDENT", "MERGED", "BLOCKED"];

/** States in which a student record belongs to no school. */
export const NO_SCHOOL_STATUSES = ["INDEPENDENT", "MERGED", "BLOCKED"];

/** Students in these states no longer hold a place (roll number, class lists). */
export const OFF_ROSTER_STATUSES = ["ALUMNI", "GRADUATED", "INACTIVE", "TRANSFERRED_OUT", ...NO_SCHOOL_STATUSES];

/**
 * Lifelong mode: the student has left the school (finished its last grade, or
 * moved to a school outside Praavyo) but the account is theirs for life. They
 * still sign in and reach their own records (journey, published results,
 * certificates, account); nothing tied to the old school's daily life.
 * INACTIVE (reason unknown) and SUSPENDED stay out on purpose.
 */
export const LIFELONG_STATUSES = ["ALUMNI", "GRADUATED", "TRANSFERRED_OUT"];

/** Every state in which a student may sign in. */
export const STUDENT_SIGN_IN_STATUSES = ["ACTIVE", ...LIFELONG_STATUSES, "INDEPENDENT"];

/**
 * Never on a public page, search result or share image. Everyone else appears
 * only while their own profile is PUBLIC.
 */
export const HIDDEN_FROM_PUBLIC_STATUSES = ["INACTIVE", "MERGED", "BLOCKED"];

/** The student joined alone and no school is connected yet. */
export function isIndependentStudentStatus(status) {
  return String(status || "").toUpperCase() === "INDEPENDENT";
}

export function isLifelongStudentStatus(status) {
  return LIFELONG_STATUSES.includes(String(status || "").toUpperCase());
}

/** States in which the school can no longer change the student's record. */
export const SCHOOL_READ_ONLY_STATUSES = ["TRANSFERRED_OUT"];

export const STUDENT_STATUS_LABELS = {
  ACTIVE: "Active",
  SUSPENDED: "Suspended",
  INACTIVE: "Inactive (left school)",
  TRANSFERRED_OUT: "Transferred out",
  ALUMNI: "Alumni (graduated)",
  GRADUATED: "Graduated",
  INDEPENDENT: "Independent student",
  MERGED: "Joined into the school's record",
  BLOCKED: "Blocked by Praavyo",
};
