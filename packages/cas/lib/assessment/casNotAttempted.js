import CasNotAttempted from '@pravyo/db/models/cas/CasNotAttempted';

/**
 * Reading and writing the "Didn't attempt" records (see the model). Who may say
 * it, and when, is checked by `setNotAttempted` in casSheetService.
 */

/** Student id → the ids of the subjects that student did not attempt in one exam. */
export async function notAttemptedByStudent({ school, academicYear, exam, grade, students }, session = null) {
  const byStudent = new Map();
  // A result that belongs to no single exam has nothing to miss.
  if (!exam) return byStudent;
  const rows = await CasNotAttempted.find({
    school, academicYear, exam, grade, active: true,
    ...(students ? { student: { $in: students } } : {}),
  }).select('student subject').session(session).lean();
  for (const row of rows) {
    const key = String(row.student);
    if (!byStudent.has(key)) byStudent.set(key, new Set());
    byStudent.get(key).add(String(row.subject));
  }
  return byStudent;
}

/** Say it or take it back, noting who and when. Returns whether anything changed. */
export async function recordNotAttempted(actor, scope, active, session) {
  const existing = await CasNotAttempted.findOne(scope).select('active').session(session).lean();
  if (Boolean(existing?.active) === active) return false;
  await CasNotAttempted.updateOne(scope, {
    $set: { active },
    $push: {
      history: {
        active,
        at: new Date(),
        byModel: actor.role === 'TEACHER' ? 'Teacher' : 'User',
        by: actor.id,
        byName: actor.name || '',
      },
    },
  }, { upsert: true, runValidators: true, session });
  return true;
}
