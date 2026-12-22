import { handler, jsonBody, HttpError } from '@pravyo/cas/lib/http/casRoute';
import { loadStudentRecords, saveStudentRecords } from '@pravyo/cas/lib/assessment/casStudentRecordService';

export const dynamic = 'force-dynamic';

export const GET = handler(({ actor, query }) => {
  const academicYear = query.get('academicYear');
  const grade = query.get('grade');
  if (!academicYear || !grade) {
    throw new HttpError('Choose a grade and academic year');
  }
  return loadStudentRecords(actor, {
    academicYear,
    grade,
    section: query.get('section') || undefined,
    exam: query.get('exam') || undefined,
  });
});

export const POST = handler(async ({ actor, request }) =>
  saveStudentRecords(actor, await jsonBody(request)),
);
