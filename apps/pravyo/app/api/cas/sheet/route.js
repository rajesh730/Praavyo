import { handler } from '@pravyo/cas/lib/http/casRoute';
import * as cas from '@/lib/exams/casEndpoints';

export const dynamic = 'force-dynamic';

// Shared with the teacher API (/api/teacher/exams/...): see lib/exams/.
export const GET = handler(cas.sheet);
export const POST = handler(cas.saveSheetEndpoint);
