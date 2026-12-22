import { defineRoute } from '@/lib/infrastructure/routeHandler';
import { successResponse, APIError } from '@/lib/infrastructure/apiResponse';
import Teacher from '@/models/Teacher';
import User from '@/models/User';
import CasSubject from '@pravyo/db/models/cas/CasSubject';
import TeacherMembership from '@pravyo/db/models/TeacherMembership';
import TeacherTeachingAssignment from '@pravyo/db/models/TeacherTeachingAssignment';
import { serializeTeacherPublicProfile } from '@/lib/portfolio/teacherPublicProfile';

export const dynamic = 'force-dynamic';

const STATUS_ORDER = { ACTIVE: 0, INACTIVE: 1, LEFT: 2 };
const subjectTitle = (subject) => subject?.titleEn || subject?.titleNe || subject?.code || '';

/**
 * GET — the signed-in teacher's own record across every school: who they are,
 * and each school they taught at, with what they taught there. Schools they
 * left stay listed (from TeacherMembership.endedAssignments), so the record
 * keeps growing with the teacher, not with any one school.
 *
 * It reads only the teacher's own rows, so it needs no current school: a
 * teacher who left every school (lifelong mode) opens it too. Their training
 * certificates come from /api/teacher/certificates.
 */
export const GET = defineRoute({ roles: ['TEACHER'], errorMessage: 'Failed to load your journey' }, async ({ session }) => {
  const teacherId = session.user.id;
  const [teacher, memberships] = await Promise.all([
    Teacher.findById(teacherId).select('name username email phone publicProfile').lean(),
    TeacherMembership.find({ teacher: teacherId })
      .select('school status designation employmentType dateOfJoining leftAt createdAt endedAssignments')
      .lean(),
  ]);
  if (!teacher) throw new APIError('Teacher account not found', 404, 'NOT_FOUND');

  const schoolIds = memberships.map((row) => row.school);
  const currentSchoolIds = memberships.filter((row) => row.status !== 'LEFT').map((row) => row.school);
  const [schools, liveAssignments] = await Promise.all([
    schoolIds.length ? User.find({ _id: { $in: schoolIds } }).select('schoolName name').lean() : [],
    currentSchoolIds.length
      ? TeacherTeachingAssignment.find({ teacher: teacherId, school: { $in: currentSchoolIds } })
        .select('school grade assignmentType subject').lean()
      : [],
  ]);
  const subjectIds = [...new Set(liveAssignments.filter((row) => row.subject).map((row) => String(row.subject)))];
  const subjects = subjectIds.length
    ? await CasSubject.find({ _id: { $in: subjectIds } }).select('code titleEn titleNe').lean()
    : [];
  const subjectById = new Map(subjects.map((subject) => [String(subject._id), subject]));
  const schoolById = new Map(schools.map((school) => [String(school._id), school]));

  const rolesFor = (membership) => {
    if (membership.status === 'LEFT') {
      return (membership.endedAssignments || []).map((row) => ({
        grade: row.grade || '',
        type: row.assignmentType || '',
        subject: row.subjectTitle || '',
      }));
    }
    return liveAssignments
      .filter((row) => String(row.school) === String(membership.school))
      .map((row) => ({
        grade: row.grade || '',
        type: row.assignmentType || '',
        subject: row.subject ? subjectTitle(subjectById.get(String(row.subject))) : '',
      }));
  };

  const history = memberships
    .map((membership) => {
      const school = schoolById.get(String(membership.school));
      return {
        id: String(membership._id),
        schoolId: String(membership.school),
        schoolName: school?.schoolName || school?.name || 'School',
        status: membership.status,
        designation: membership.designation || '',
        employmentType: membership.employmentType || '',
        joinedAt: membership.dateOfJoining || membership.createdAt || null,
        leftAt: membership.status === 'LEFT' ? membership.leftAt || null : null,
        roles: rolesFor(membership),
      };
    })
    .sort((a, b) => (STATUS_ORDER[a.status] ?? 3) - (STATUS_ORDER[b.status] ?? 3)
      || new Date(b.joinedAt || 0) - new Date(a.joinedAt || 0));

  return successResponse(200, 'Journey loaded', {
    teacher: {
      id: String(teacher._id || teacherId),
      name: teacher.name || '',
      username: teacher.username || '',
      email: teacher.email || '',
      phone: teacher.phone || '',
      publicProfile: serializeTeacherPublicProfile({ ...teacher, _id: teacher._id || teacherId }),
    },
    schools: history,
  });
});
