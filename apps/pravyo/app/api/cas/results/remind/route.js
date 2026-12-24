import { handler, jsonBody } from '@pravyo/cas/lib/http/casRoute';
import { assert } from '@pravyo/cas/lib/http/casAccess';
import { loadExamPublishing } from '@pravyo/cas/lib/report/casReportService';
import { remindTeachers } from '@/lib/exams/marksReminder';

export const dynamic = 'force-dynamic';

/** POST { academicYear, exam, grade }: alert the teachers whose CAS marks are still missing. */
export const POST = handler(async ({ actor, request }) => {
  const { academicYear, exam, grade } = await jsonBody(request);
  assert(exam && grade, 'Choose an exam and a grade');
  return remindTeachers({ actor, kind: 'CAS', check: await loadExamPublishing(actor, { academicYear, exam, grade }) });
});
