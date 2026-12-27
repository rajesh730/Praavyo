const HOME = {
  SUPER_ADMIN: "/admin/dashboard",
  SCHOOL_ADMIN: "/school/dashboard",
  TEACHER: "/teacher/dashboard",
  STUDENT: "/student/school-wall",
  PARENT: "/parent",
  ORGANIZER: "/organizer/dashboard",
};

/** The first page a person sees after signing in. */
export const homeOfRole = (role) => HOME[role] || "/";
