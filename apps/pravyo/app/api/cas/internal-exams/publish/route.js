import { jsonBody } from '@pravyo/cas/lib/http/casRoute';
import { internalExamHandler } from '@/lib/exams/internalExamLock';
import { publishExam, unpublishExam } from '@pravyo/cas/lib/internal-exam/internalExamService';
import { trackResultPublishing } from '@/lib/exams/publishTracking';

export const dynamic = 'force-dynamic';

// { exam, publish: true } publishes every card; { exam, publish: false } takes them down.
export const POST = internalExamHandler(async ({ actor, request }) => {
  const body = await jsonBody(request);
  const publish = body.publish !== false;
  const result = publish ? await publishExam(actor, body) : await unpublishExam(actor, body);
  await trackResultPublishing({ kind: 'INTERNAL', publish, actor, body, request });
  return result;
});
