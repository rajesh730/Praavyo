import { handler, jsonBody } from '@pravyo/cas/lib/http/casRoute';
import { correctCasCard, loadCasCorrection } from '@pravyo/cas/lib/report/casCorrectionService';
import { afterCorrection } from '@/lib/exams/publishTracking';

export const dynamic = 'force-dynamic';

/** GET ?report: one published CAS card with the scores behind it, ready to correct. */
export const GET = handler(({ actor, query }) => loadCasCorrection(actor, { report: query.get('report') }));

/** POST { report, reason, corrections, subjects }: correct that student's card. The rest of the grade stays as it is. */
export const POST = handler(async ({ actor, request }) => {
  const saved = await correctCasCard(actor, await jsonBody(request));
  await afterCorrection({ kind: 'CAS', actor, saved, request });
  return saved;
});
