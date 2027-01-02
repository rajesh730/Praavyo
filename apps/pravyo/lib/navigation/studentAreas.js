/**
 * The screens that work without a school. The others are hidden until one is
 * connected; their address opens /student/connect-school instead.
 * Used by proxy.js and the menu, so the two always agree.
 */
export const CONNECT_SCHOOL_PATH = "/student/connect-school";

const OPEN_WITHOUT_SCHOOL = [
  "/student/dashboard",
  // Without a school: the writing and magazines that everyone may read.
  "/student/school-wall",
  "/student/magazine",
  "/student/learn",
  "/student/khoj",
  "/student/search",
  "/student/connections",
  "/student/events",
  "/student/notices",
  // With students who follow each other.
  "/student/messages",
  "/student/writing",
  "/student/journey",
  "/student/account",
  CONNECT_SCHOOL_PATH,
];

export function isOpenWithoutSchool(pathname) {
  return OPEN_WITHOUT_SCHOOL.some((area) => pathname === area || pathname.startsWith(`${area}/`));
}
