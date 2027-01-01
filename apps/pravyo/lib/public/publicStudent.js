import { HIDDEN_FROM_PUBLIC_STATUSES } from "@pravyo/db/studentStatus";

/** The students who have a page that anyone may open. */
export const PUBLIC_STUDENT = {
  isDeleted: { $ne: true },
  status: { $nin: HIDDEN_FROM_PUBLIC_STATUSES },
  "publicProfile.visibility": "PUBLIC",
};

/** The students whose page everyone signed in to Praavyo may open. */
export const ON_PRAAVYO_STUDENT = { ...PUBLIC_STUDENT, "publicProfile.visibility": { $in: ["PRAAVYO", "PUBLIC"] } };

/** Where people who are signed in open it, or "" while only the student sees it. */
export function openProfileHref(student) {
  const open = ["PRAAVYO", "PUBLIC"].includes(student?.publicProfile?.visibility) && !student.isDeleted && !HIDDEN_FROM_PUBLIC_STATUSES.includes(student.status);
  return open ? `/people/${student._id}` : "";
}

/** Who may open a page that is for everyone on Praavyo. An organiser must also be approved (signedInReader). */
export const ON_PRAAVYO_ROLES = ["STUDENT", "TEACHER", "SCHOOL_ADMIN", "ORGANIZER", "SUPER_ADMIN"];

/** The address of a student's public page, or "" while it is private: a link there would lead nowhere. */
export function publicStudentHref(student) {
  const open = student?.publicProfile?.visibility === "PUBLIC" && !student.isDeleted && !HIDDEN_FROM_PUBLIC_STATUSES.includes(student.status);
  return open ? `/students/${student._id}` : "";
}
