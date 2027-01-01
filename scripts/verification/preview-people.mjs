/** Invented school, teacher, students, parent and Super Admin for the preview. */
export const PREVIEW_PASSWORD = 'preview-only';

export async function seedPreview(db, bcrypt, ObjectId) {
  const password = await bcrypt.hash(PREVIEW_PASSWORD, 4);
  const now = new Date();
  const stamp = { createdAt: now, updatedAt: now, isDeleted: false, authVersion: 0 };
  const [admin, school, other, teacher, organizer] = [1, 2, 3, 4, 5].map(() => new ObjectId());

  await db.collection('users').insertMany([
    { _id: admin, email: 'admin@example.test', password, role: 'SUPER_ADMIN', name: 'Preview Admin', status: 'APPROVED', ...stamp },
    { _id: school, email: 'school@example.test', password, role: 'SCHOOL_ADMIN', name: 'Meera Rai', schoolName: 'Himal Example School', schoolPhone: '9800000001', schoolCode: '990000001', district: 'Kaski', municipality: 'Pokhara', province: 'Gandaki', status: 'APPROVED', ...stamp },
    { _id: other, email: 'other@example.test', password, role: 'SCHOOL_ADMIN', name: 'Hari Thapa', schoolName: 'Terai Example School', schoolPhone: '9800000002', schoolCode: '990000002', district: 'Chitwan', municipality: 'Bharatpur', province: 'Bagmati', status: 'APPROVED', ...stamp },
    { _id: organizer, email: 'organizer@example.test', password, role: 'ORGANIZER', name: 'Gita Lama', organizationName: 'Clean Air Example Club', organizationType: 'Club', phone: '9800000003', district: 'Kaski', status: 'APPROVED', ...stamp },
  ]);

  await db.collection('teachers').insertOne({ _id: teacher, name: 'Ram Rai', email: 'teacher@example.test', username: 'ram.rai', password, focusArea: 'Science', subject: 'Science', school, status: 'ACTIVE', ...stamp });
  await db.collection('teachermemberships').insertOne({ teacher, school, status: 'ACTIVE', ...stamp });
  await db.collection('teacherteachingassignments').insertOne({ school, teacher, grade: 'Grade 8', assignmentType: 'CLASS_TEACHER', subject: null, assignedBy: school, ...stamp });

  const names = ['Sita Sharma', 'Bikash Gurung', 'Asmi Tamang', 'Nabin Chaudhary', 'Puja Magar', 'Rohan Karki', 'Anjali Shrestha'];
  const students = names.map((name, index) => {
    const [firstName, lastName] = name.split(' ');
    const at = index === 6 ? other : school;
    return {
      _id: new ObjectId(), firstName, lastName, name, username: `${firstName.toLowerCase()}.preview`, password,
      platformStudentId: `PRV-PREVIEW-${index + 1}`, iemisNumber: `99000000000000${index + 1}`,
      grade: 'Grade 8', rollNumber: String(index + 1), school: at, status: 'ACTIVE', gender: index % 2 ? 'MALE' : 'FEMALE', ...stamp,
    };
  });
  await db.collection('students').insertMany(students);
  return { admin, school, other, teacher, organizer, students };
}
