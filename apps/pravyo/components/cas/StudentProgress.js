'use client';

import { useEffect, useState } from 'react';
import { SubjectCard } from '@/components/parent/ChildProgress';
import { pickBilingual } from '@pravyo/cas/lib/curriculum/casBilingual';
import { createTranslator } from '@/lib/parents/parentI18n';
import styles from './PublishedResults.module.css';

const t = createTranslator('en');
// Nepali, Serofero and Social Studies are written only in Nepali.
const pick = (en, ne) => pickBilingual(en, ne, 'en');

/** One card for each subject; a tap opens its themes. */
export function ProgressSubjects({ subjects }) {
  return (
    <div className="space-y-3">
      {subjects.map((subject) => <SubjectCard key={subject.subject.id} subject={subject} pick={pick} t={t} />)}
    </div>
  );
}

/**
 * The student's own progress this year, subject by subject, from the results
 * the school has published — the same view their parents have.
 */
export default function StudentProgress() {
  const [state, setState] = useState({ loading: true, error: '', data: null });

  useEffect(() => {
    let live = true;
    fetch('/api/student/progress', { cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.message || 'Progress is not available right now.');
        if (live) setState({ loading: false, error: '', data: json.data });
      })
      .catch((error) => live && setState({ loading: false, error: error.message, data: null }));
    return () => {
      live = false;
    };
  }, []);

  const { loading, error, data } = state;
  return (
    <section className={styles.page}>
      <h1 className="sr-only">My progress</h1>
      {loading ? (
        <div className="h-72 animate-pulse rounded-card bg-surface-2" />
      ) : error || !data ? (
        <p className="card p-4 text-sm text-danger">{error || 'Something went wrong.'}</p>
      ) : !data.available ? (
        <p className="card p-4 text-sm text-muted">
          {data.reason === 'NOT_CAS_GRADE'
            ? `Progress by theme is kept for Grades 1–5. ${data.grade || ''} results appear under Results once the school publishes them.`
            : 'Progress is not available yet.'}
        </p>
      ) : !data.subjects.some((subject) => subject.totals?.assessedCount) ? (
        <p className="card p-4 text-sm text-muted">Your progress appears here once the school publishes a result.</p>
      ) : (
        <>
          <p className="mb-3 text-xs text-muted">{t('progress.levels')}</p>
          <ProgressSubjects subjects={data.subjects} />
        </>
      )}
    </section>
  );
}
