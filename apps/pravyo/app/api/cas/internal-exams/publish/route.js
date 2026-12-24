import { jsonBody } from '@pravyo/cas/lib/http/casRoute';
import { internalExamHandler } from '@/lib/exams/internalExamLock';
import { loadPublishing, publishExam, unpublishExam } from '@pravyo/cas/lib/internal-exam/internalExamService';
import { trackResultPublishing } from '@/lib/exams/publishTracking';
import { withReminders } from '@/lib/exams/marksReminder';

export const dynamic = 'force-dynamic';

/**
 * GET ?exam or ?academicYear -> where every grade stands (Publish results page)
 * GET ?exam&grade            -> one grade's check before its results go out
 */
export const GET = internalExamHandler(async ({ actor, query }) => {
  const asked = Object.fromEntries([...query].filter(([, value]) => value));
  const data = await loadPublishing(actor, asked);
  return asked.grade ? data : withReminders(actor, 'INTERNAL', data);
});

// { exam, publish: true } publishes every card; { exam, publish: false } takes them down.
export const POST = internalExamHandler(async ({ actor, request }) => {
  const body = await jsonBody(request);
  const publish = body.publish !== false;
  const result = publish ? await publishExam(actor, body) : await unpublishExam(actor, body);
  await trackResultPublishing({ kind: 'INTERNAL', publish, actor, body, request });
  return result;
});
