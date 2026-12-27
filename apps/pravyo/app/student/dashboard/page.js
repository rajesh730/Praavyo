import { redirect } from "next/navigation";

/** A student has no Home (owner, 2026-12-27): the Wall is first. Older notifications and bookmarks still come here. */
export default function StudentDashboard() {
  redirect("/student/school-wall");
}
