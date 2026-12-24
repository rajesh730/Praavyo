import { handler, jsonBody } from '@pravyo/cas/lib/http/casRoute';
import { changeExamPublishing, loadExamPublishing } from '@pravyo/cas/lib/report/casReportService';
import { trackResultPublishing } from '@/lib/exams/publishTracking';
import { withReminders } from '@/lib/exams/marksReminder';

export const dynamic = 'force-dynamic';

/**
 * Publishing CAS results, a whole grade at a time.
 * GET ?exam or ?academicYear         -> where every grade stands (Publish results page)
 * GET ?academicYear&grade&exam       -> one grade's check before its results go out
 * GET ?academicYear&grade            -> published student count per exam (Manage Exams)
 */
export const GET = handler(async ({ actor, query }) => {
  const asked = Object.fromEntries([...query].filter(([, value]) => value));
  const data = await loadExamPublishing(actor, asked);
  return asked.grade ? data : withReminders(actor, 'CAS', data);
});

/** POST { academicYear, grade, exam, action: 'publish' | 'unpublish' } */
export const POST = handler(async ({ actor, request }) => {
  const body = await jsonBody(request);
  const result = await changeExamPublishing(actor, body);
  await trackResultPublishing({ kind: 'CAS', publish: body.action !== 'unpublish', actor, body, request });
  return result;
});
