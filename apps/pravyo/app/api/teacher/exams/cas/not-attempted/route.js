import { teacherHandler } from '@pravyo/cas/lib/http/casRoute';
import * as cas from '@/lib/exams/casEndpoints';

export const dynamic = 'force-dynamic';

// Teacher API. Same endpoint as the school's /api/cas/not-attempted
// (lib/exams/); the service limits a teacher to their own grades and subjects.
export const POST = teacherHandler(cas.notAttempted);
