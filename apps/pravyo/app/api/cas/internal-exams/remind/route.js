import { jsonBody } from '@pravyo/cas/lib/http/casRoute';
import { assert } from '@pravyo/cas/lib/http/casAccess';
import { internalExamHandler } from '@/lib/exams/internalExamLock';
import { loadPublishing } from '@pravyo/cas/lib/internal-exam/internalExamService';
import { remindTeachers } from '@/lib/exams/marksReminder';

export const dynamic = 'force-dynamic';

/** POST { exam, grade }: alert the teachers whose internal exam marks are still missing. */
export const POST = internalExamHandler(async ({ actor, request }) => {
  const { academicYear, exam, grade } = await jsonBody(request);
  assert(exam && grade, 'Choose an exam and a grade');
  return remindTeachers({ actor, kind: 'INTERNAL', check: await loadPublishing(actor, { academicYear, exam, grade }) });
});
