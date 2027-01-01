'use client';
import { readJson } from "@/lib/client/readJson";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { ChartColumn } from 'lucide-react';
import { translate } from '@/lib/parents/parentI18n';
import { useParentApp } from '@/components/parent/ParentAppContext';
import DashboardLayout from '@/components/layout/DashboardLayout';
import Report from './Report';
import ReportMistake from '@/components/student/ReportMistake';
import styles from './PublishedResults.module.css';
import { academicYearDisplayLabel } from '@pravyo/core/nepaliDate';
import { LearningSwitch } from '@/components/parent/ChildProgress';

/**
 * Student Result — the report cards a school has published, as a guardian or
 * student reads them. Opens straight onto the newest card; earlier years sit in
 * a switcher above it. The card is drawn by the same component the school
 * previews and prints on its own Student Result screen.
 */
export function ParentResults({ reportId }) {
  const { selectedChildId, t, preferences } = useParentApp();
  return <Results key={`${selectedChildId}:${reportId || ''}`} childId={selectedChildId} reportId={reportId} role="parent" t={t} calendar={preferences.calendarPreference} />;
}
export function StudentResults({ reportId }) { return <DashboardLayout><Results role="student" reportId={reportId} /></DashboardLayout>; }

function usePublished(childId, reportId, enabled) {
  const [state, setState] = useState({ data: null, error: '' });
  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    const query = new URLSearchParams({ ...(childId ? { studentId: childId } : {}), ...(reportId ? { report: reportId } : {}) });
    fetch(`/api/cas-published?${query}`, { signal: controller.signal, cache: 'no-store' }).then(async response => {
      const result = await readJson(response); if (!response.ok) throw new Error(result.error || result.message || 'Result unavailable');
      setState({ data: result.data, error: '' });
    }).catch(error => { if (error.name !== 'AbortError') setState({ data: null, error: error.message }); });
    return () => controller.abort();
  }, [childId, reportId, enabled]);
  return state;
}

/** A student's progress this year, made from the CAS results. Closed after leaving school. */
function ProgressLink() {
  const lifelong = useSession().data?.user?.lifelong;
  if (lifelong) return null;
  return <p className="mb-3 flex justify-end"><Link href="/student/learning/progress" className="btn btn-secondary btn-sm"><ChartColumn aria-hidden="true" /> My progress</Link></p>;
}

// Students read English; a parent reads the language they chose.
const english = (key, params) => translate('en', key, params);

function Results({ role, childId, reportId, t = english, calendar }) {
  const ready = role !== 'parent' || Boolean(childId);
  const list = usePublished(childId, null, ready);
  const reports = list.data || [];
  const openId = reportId || reports[0]?._id;
  const open = usePublished(childId, openId, ready && Boolean(openId));

  if (list.error) return <p role="alert">{list.error}</p>;
  if (!list.data) return <p role="status">{t('common.loading')}</p>;

  return <section className={styles.page}>
    {role === 'parent' && <LearningSwitch />}
    {role === 'student' && reports.some(({ kind }) => kind === 'CAS') && <ProgressLink />}
    <h1 className="sr-only">{t('progress.results')}</h1>
    {reports.length > 1 && <nav className={styles.years} aria-label={t('results.published')}>
      {reports.map(report => <a key={report._id} href={`/${role}/learning/cas/${report._id}`}
        aria-current={report._id === openId ? 'page' : undefined}>
        {[
          report.kind === 'INTERNAL' ? t('results.internal') : 'CAS',
          report.snapshot?.examTitle || academicYearDisplayLabel(
            report.snapshot?.academicYear?.label,
            { yearStart: report.snapshot?.academicYear?.yearStart, calendar },
          ),
          report.snapshot?.student?.grade,
        ].filter(Boolean).join('\u00a0· ') || t('results.result')}
      </a>)}
    </nav>}
    {!reports.length && !reportId ? <p className={styles.empty}>{t('results.none')}</p>
      : open.error ? <p role="alert">{open.error}</p>
      : !open.data ? <p role="status">{t('common.loading')}</p>
      : <><div className={styles.report}><Report report={open.data} t={t} /></div>
        {role === 'student' && <p className="mt-3 flex justify-end"><ReportMistake kind="RESULT" id={openId} title={open.data.snapshot?.examTitle || t('results.result')} /></p>}</>}
  </section>;
}
