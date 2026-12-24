import { jsonBody } from '@pravyo/cas/lib/http/casRoute';
import { internalExamHandler } from '@/lib/exams/internalExamLock';
import { correctInternalCard, loadInternalCorrection } from '@pravyo/cas/lib/internal-exam/internalCorrection';
import { afterCorrection } from '@/lib/exams/publishTracking';

export const dynamic = 'force-dynamic';

/** GET ?report: one published internal exam card with the marks behind it, ready to correct. */
export const GET = internalExamHandler(({ actor, query }) => loadInternalCorrection(actor, { report: query.get('report') }));

/** POST { report, reason, corrections, entries }: correct that student's card. The rest of the grade stays as it is. */
export const POST = internalExamHandler(async ({ actor, request }) => {
  const saved = await correctInternalCard(actor, await jsonBody(request));
  await afterCorrection({ kind: 'INTERNAL', actor, saved, request });
  return saved;
});
