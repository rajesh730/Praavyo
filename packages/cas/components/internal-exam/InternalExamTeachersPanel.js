'use client';

import Link from 'next/link';
import { useCasQuery } from '../../lib/client/useCas.js';
import { Alert, Spinner } from '../ui/Kit.js';

/**
 * Who enters each subject's marks in one grade's internal exam. Read-only:
 * the Teachers page decides it (a subject teacher of a grade enters that
 * subject in every internal exam of the grade, and nothing else), so nobody
 * can give an English teacher Nepali here (owner, 2026-11-20).
 */
export default function InternalExamTeachersPanel({ exam, t }) {
  const query = useCasQuery(`/api/cas/internal-exams/teachers?${new URLSearchParams({ exam: exam.id })}`);
  const subjects = query.data?.subjects || [];

  return (
    <section className="mt-3" aria-label={t(`${exam.name} teachers`, `${exam.name} शिक्षक`)}>
      <Alert tone="danger">{query.error}</Alert>
      {query.loading && !query.data ? <Spinner label={t('Loading teachers…', 'शिक्षक लोड हुँदैछ…')} />
        : !subjects.length ? <p className="text-sm text-muted">{t('This grade has no examined subjects.', 'यस कक्षामा परीक्षा हुने विषय छैन।')}</p>
          : (
            <ul className="m-0 list-none divide-y divide-line rounded-card border border-line p-0 text-sm">
              {subjects.map((subject) => (
                <li key={subject.id} className="flex items-baseline justify-between gap-3 px-3.5 py-2.5">
                  <span className="min-w-0 break-words font-medium text-ink">{t(subject.titleEn, subject.titleNe) || subject.code}</span>
                  {subject.teachers.length
                    ? <span className="text-right text-body">{subject.teachers.map((teacher) => teacher.name).join(', ')}</span>
                    : <span className="shrink-0 text-warning">{t('No teacher yet', 'शिक्षक छैन')}</span>}
                </li>
              ))}
            </ul>
          )}
      <Link href="/school/dashboard?tab=teachers" className="btn btn-soft btn-sm mt-3">{t('Change on the Teachers page', 'शिक्षक पृष्ठमा बदल्नुहोस्')}</Link>
    </section>
  );
}
