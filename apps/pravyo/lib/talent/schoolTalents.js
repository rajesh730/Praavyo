// Which students the school's Talent Discovery screen lists, and for what.

const isApproved = ({ profile }) => profile.schoolApproval?.status === "APPROVED";
/** Approved, and the school recorded that the student agreed. */
const isAllowed = (student) => isApproved(student) && Boolean(student.profile.schoolApproval.studentPermissionConfirmed);

/**
 * The students with a talent, the ones still to approve first. Most students
 * have none, so they are listed only when searched for by name or grade.
 */
export function talentStudents(students, search = "") {
  const query = search.trim().toLowerCase();
  if (query) return students.filter(({ name, grade }) => `${name} ${grade}`.toLowerCase().includes(query));
  return students
    .filter((student) => student.profile.categories?.length > 0 || student.profile.studentOptIn || isApproved(student))
    .sort((a, b) => isApproved(a) - isApproved(b));
}

/** Who can be put forward for an opportunity: allowed, with that talent, in a grade it is for. */
export const matchingStudents = (students, { category, talent, eligibleGrades }) =>
  students.filter((student) =>
    isAllowed(student)
    && (!eligibleGrades?.length || eligibleGrades.includes(student.grade))
    && student.profile.categories.some((row) => row.category === category && row.item === talent));
