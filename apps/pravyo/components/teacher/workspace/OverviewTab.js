'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, ClipboardCheck, FileSpreadsheet, Repeat } from 'lucide-react';
import MyTrainings from '@/components/trainings/MyTrainings';
import { gradeSummaries, openMarkEntry } from './shared';

/** The whole row opens the marks; a phone has no room for a button beside the name. */
function MarksRow({ icon: Icon, name, about }) {
  return (
    <>
      <Icon aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold leading-snug">{name}</span>
        <span className="block text-xs text-muted">{about}</span>
      </span>
      <span className="btn btn-primary btn-sm hidden shrink-0 sm:inline-flex">Enter marks</span>
      <ChevronRight aria-hidden className="sm:hidden" />
    </>
  );
}

/** What the teacher must do first: the marks still to enter, or nothing. */
export function MarksToEnter({ workspace }) {
  const router = useRouter();
  // A fully published exam is locked, so it is not waiting for marks.
  const open = workspace.examAccess.filter((row) => row.publishStatus !== 'PUBLISHED');
  const internal = workspace.internalOpen || 0;
  if (!open.length && !internal) return null;

  return (
    <section aria-labelledby="marks-to-enter" className="mb-5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id="marks-to-enter">Marks to enter</h2>
        {open.length > 5 && (
          <Link href="/teacher/exams/cas" className="inline-flex shrink-0 items-center gap-0.5 text-sm font-semibold text-brand">
            See all {open.length} <ChevronRight aria-hidden size={16} />
          </Link>
        )}
      </div>
      <ul className="list m-0 list-none divide-y divide-line p-0">
        {internal > 0 && (
          <li>
            <Link href="/teacher/exams/internal" className="list-row">
              <MarksRow icon={FileSpreadsheet} name="Internal Exam" about={`${internal} subject${internal === 1 ? '' : 's'} open`} />
            </Link>
          </li>
        )}
        {open.slice(0, 5).map((row) => (
          <li key={`${row.examId}-${row.grade}-${row.subjectId}`}>
            <button type="button" onClick={() => openMarkEntry(router, row)} className="list-row">
              <MarksRow icon={ClipboardCheck} name={`${row.subject}\u00a0· ${row.grade}`} about={`CAS\u00a0· ${row.exam}`} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Below the day's work: trainings, then the grades this teacher has. */
export default function OverviewTab({ workspace }) {
  const grades = gradeSummaries(workspace);

  return (
    <div className="space-y-5">
      <MyTrainings />

      {grades.length === 0 ? (
        <p className="card p-4 text-sm text-muted">Your school has not assigned you any grades or subjects yet.</p>
      ) : (
        <section aria-labelledby="my-grades">
          <h2 id="my-grades" className="mb-2">My grades</h2>
          <ul className="list">
            {grades.map((entry) => (
              <li key={entry.grade} className="list-row">
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{entry.grade}</span>
                    {entry.classTeacher && <span className="badge badge-brand text-xs">Class teacher</span>}
                  </span>
                  {entry.subjects.length > 0 && <span className="block truncate text-xs text-muted">{entry.subjects.join(', ')}</span>}
                </span>
                {entry.students > 0 && <span className="shrink-0 text-sm text-muted">{entry.students} student{entry.students === 1 ? '' : 's'}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {workspace.canSwitchSchool && (
        <Link href="/teacher/select-school" className="btn btn-secondary inline-flex items-center gap-1.5"><Repeat aria-hidden size={16} /> Switch school</Link>
      )}
    </div>
  );
}
