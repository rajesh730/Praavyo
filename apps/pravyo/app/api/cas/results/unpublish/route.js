import { handler, jsonBody } from '@pravyo/cas/lib/http/casRoute';
import { unpublishExamResults } from '@pravyo/cas/lib/report/casReportService';
import { trackResultPublishing } from '@/lib/exams/publishTracking';

export const dynamic = 'force-dynamic';

/** Unpublish (delete) a whole exam's report cards for one grade. */
export const POST = handler(async ({ actor, request }) => {
  const body = await jsonBody(request);
  const result = await unpublishExamResults(actor, body);
  await trackResultPublishing({ kind: 'CAS', publish: false, actor, body, request });
  return result;
});
