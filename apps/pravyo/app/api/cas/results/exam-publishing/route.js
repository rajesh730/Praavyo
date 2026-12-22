import { handler, jsonBody } from '@pravyo/cas/lib/http/casRoute';
import { changeExamPublishing, loadExamPublishing } from '@pravyo/cas/lib/report/casReportService';
import { trackResultPublishing } from '@/lib/exams/publishTracking';

export const dynamic = 'force-dynamic';

/**
 * Manage Exams publishing for one grade.
 * GET ?academicYear&grade          -> published student count per exam
 * GET ?academicYear&grade&exam     -> one exam's summary before publishing
 */
export const GET = handler(({ actor, query }) =>
  loadExamPublishing(actor, {
    academicYear: query.get('academicYear') || '',
    grade: query.get('grade') || '',
    ...(query.get('exam') ? { exam: query.get('exam') } : {}),
  }),
);

/** POST { academicYear, grade, exam, action: 'publish' | 'unpublish' } */
export const POST = handler(async ({ actor, request }) => {
  const body = await jsonBody(request);
  const result = await changeExamPublishing(actor, body);
  await trackResultPublishing({ kind: 'CAS', publish: body.action !== 'unpublish', actor, body, request });
  return result;
});
