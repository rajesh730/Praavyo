import { HIDDEN_FROM_PUBLIC_STATUSES } from "@pravyo/db/studentStatus";

/** The students who have a page that anyone may open. */
export const PUBLIC_STUDENT = {
  isDeleted: { $ne: true },
  status: { $nin: HIDDEN_FROM_PUBLIC_STATUSES },
  "publicProfile.visibility": "PUBLIC",
};

/** The address of a student's public page, or "" while it is private: a link there would lead nowhere. */
export function publicStudentHref(student) {
  const open = student?.publicProfile?.visibility === "PUBLIC" && !student.isDeleted && !HIDDEN_FROM_PUBLIC_STATUSES.includes(student.status);
  return open ? `/students/${student._id}` : "";
}
