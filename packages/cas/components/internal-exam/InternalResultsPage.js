'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { Download, Printer, Send } from 'lucide-react';
import { hasAttendance, hasExtraActivities } from '@pravyo/core/casSupplementary';
import { hasActivityMarks } from '@pravyo/core/internalActivities';
import { subjectsWithoutCreditHours } from '@pravyo/core/casGrading';
import { useCas } from '../layout/CasLayout.js';
import { useCasQuery } from '../../lib/client/useCas.js';
import { downloadSheets } from '../../lib/client/pdfDownload.js';
import { Alert, Badge, Button, Card, EmptyState, PageHeader, Spinner } from '../ui/Kit.js';
import InternalExamReport from '../report/InternalExamReport.js';
import A4Viewport from '../report/A4Viewport.js';
import CreditHoursNotice from '../result/CreditHoursNotice.js';
import { InternalExamFilterBar, useInternalExamFilters } from './InternalExamFilters.js';

/**
 * Internal exam results: every student's report card, to check, print and
 * download. Before publishing the cards are a live preview of the marks;
 * publishing (on Publish results) freezes them.
 */
export default function InternalResultsPage() {
  const { actor, lang, t } = useCas();
  const filters = useInternalExamFilters();
  const { exam, section, examsQuery } = filters;
  const isSchool = actor?.role === 'SCHOOL_ADMIN';
  const cardsQuery = useCasQuery(
    isSchool && exam ? `/api/cas/internal-exams/cards?${new URLSearchParams({ exam: exam.id, ...(section ? { section } : {}) })}` : null,
  );
  const cards = cardsQuery.data || [];
  const [downloading, setDownloading] = useState(false);
  const sheetsRef = useRef(null);

  const incomplete = cards.filter((card) => (card.snapshot?.subjects || []).some((line) => !line.entered)).length;
  // The same rule publishing checks.
  const missingCredits = exam?.published ? [] : [...new Map(cards
    .flatMap((card) => subjectsWithoutCreditHours(card.snapshot?.subjects))
    .map((subject) => [subject.id, subject])).values()];
  // Not a blocker: an unfilled section is simply left off the card.
  const missingRecords = cards.filter((card) =>
    !hasAttendance(card.snapshot?.attendance) || !(Array.isArray(card.snapshot?.activities)
      ? !card.snapshot.activities.length || hasActivityMarks(card.snapshot.activities)
      : hasExtraActivities(card.snapshot?.extraActivities))).length;

  async function download() {
    setDownloading(true);
    try {
      await downloadSheets(sheetsRef.current?.querySelectorAll('.cas-a4') || [], `${exam.grade}${section ? ` ${section}` : ''} - ${exam.name}`);
    } catch (reason) {
      window.alert(reason.message);
    } finally {
      setDownloading(false);
    }
  }

  if (!isSchool) {
    return (
      <Card>
        <EmptyState title={t('Results are published by the school', 'नतिजा विद्यालयले प्रकाशित गर्छ')} description={t('Enter your marks on Mark Entry; the school checks and publishes them.', 'Mark Entry मा अङ्क प्रविष्ट गर्नुहोस्।')} />
      </Card>
    );
  }

  return (
    <>
      <div className="cas-print-hide">
        <PageHeader
          eyebrow={t('Internal Exam', 'आन्तरिक परीक्षा')}
          title={t('Results', 'नतिजा')}
          description={t('Published cards appear to parents and students.', 'प्रकाशित नतिजा पत्र अभिभावक र विद्यार्थीले देख्छन्।')}
          actions={exam && cards.length > 0 && (
            <>
              <Button variant="secondary" onClick={() => window.print()}><Printer size={16} aria-hidden /> {t('Print', 'प्रिन्ट')}</Button>
              <Button variant="secondary" disabled={downloading} onClick={download}><Download size={16} aria-hidden /> {downloading ? t('Preparing PDF…', 'PDF तयार हुँदैछ…') : t('Download PDF', 'PDF डाउनलोड')}</Button>
              <Link href={`/school/internal-exam/exams/publish?exam=${exam.id}`} className="btn btn-primary"><Send size={16} aria-hidden /> {t('Publish results', 'नतिजा प्रकाशन')}</Link>
            </>
          )}
        />
        <InternalExamFilterBar filters={filters} t={t} />
        <Alert tone="danger">{cardsQuery.error}</Alert>
        <CreditHoursNotice subjects={missingCredits} t={t} />
        {exam && cards.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
            {exam.published ? <Badge tone="success">{t('Published', 'प्रकाशित')}</Badge> : <Badge>{t('Preview — not published', 'पूर्वावलोकन — अप्रकाशित')}</Badge>}
            <span className="text-muted">{cards.length} {t('students', 'विद्यार्थी')}</span>
            {!exam.published && incomplete > 0 && (
              <Badge tone="warning">{t(`${incomplete} student${incomplete === 1 ? ' has' : 's have'} missing marks`, `${incomplete} विद्यार्थीको अङ्क बाँकी`)}</Badge>
            )}
            {!exam.published && missingRecords > 0 && (
              <Link href="/school/internal-exam/attendance" className="text-warning underline">
                {t(
                  `${missingRecords} card${missingRecords === 1 ? ' has' : 's have'} no attendance or extra activities — fill them in`,
                  `${missingRecords} नतिजा पत्रमा हाजिरी वा अतिरिक्त क्रियाकलाप छैन — भर्नुहोस्`,
                )}
              </Link>
            )}
          </div>
        )}
      </div>

      {!exam ? (
        examsQuery.loading ? <Card><Spinner /></Card>
          : <Card><EmptyState title={t('No internal exam for this grade yet', 'यस कक्षाको आन्तरिक परीक्षा छैन')} /></Card>
      ) : cardsQuery.loading ? <Card><Spinner label={t('Building report cards…', 'नतिजा पत्र बन्दैछ…')} /></Card>
        : !cards.length ? <Card><EmptyState title={t('No students to show', 'विद्यार्थी छैनन्')} /></Card>
          : (
            <div ref={sheetsRef} className={`space-y-6 ${lang === 'ne' ? 'cas-ne' : ''}`}>
              {cards.map((card) => (
                <div key={card._id} className="mx-auto max-w-[210mm]">
                  <A4Viewport><InternalExamReport report={card} lang={lang} /></A4Viewport>
                </div>
              ))}
            </div>
          )}
    </>
  );
}
