'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, CalendarDays, Send } from 'lucide-react';
import { useCas } from '../layout/CasLayout.js';
import { invalidateCasQueryCache, useCasMutation, useCasQuery } from '../../lib/client/useCas.js';
import { gradeRangeText } from '@pravyo/core/gradeRange';
import { PUBLISH_KINDS, markPublished, publishEach } from '../../lib/client/publishGrades.js';
import { Alert, Button, Card, EmptyState, PageHeader, Spinner } from '../ui/Kit.js';
import PublishCheckDialog, { nothingInExam } from './PublishCheckDialog.js';
import { PublishReadyDialog, UnpublishDialog } from './PublishDialogs.js';
import PublishExamBar from './PublishExamBar.js';
import PublishGradeRow from './PublishGradeRow.js';

const NONE = [];

/**
 * Publish results: every grade of one exam on one page, with the one thing to
 * do next for each, and one button for all the grades that are ready (owner,
 * 2026-12-23). Opened from Manage Exams on ?exam=<id>. CAS and the Internal
 * Exam are two separate exams, so each has its own page; `kind` says which.
 */
export default function PublishGradesPage({ kind }) {
  const { academicYear, setYearId, actor, t } = useCas();
  const source = PUBLISH_KINDS[kind];
  const linked = useSearchParams().get('exam') || '';
  const [examId, setExamId] = useState(linked);
  const yearId = academicYear?.id || '';
  // The grade going out now, while publishing.
  const [step, setStep] = useState(null);
  const overview = useCasQuery(examId || yearId ? source.overview({ exam: examId, academicYear: yearId }) : null, { paused: Boolean(step) });
  const { run, pending, error, success, setError, setSuccess } = useCasMutation();
  // { check: line } | { unpublish: line } | { ready: true }
  const [dialog, setDialog] = useState(null);
  // Why a grade was refused, by grade: shown on its own row.
  const [problems, setProblems] = useState({});

  const exam = overview.data?.exam || null;
  const grades = overview.data?.grades || NONE;
  const ready = grades.filter((line) => line.state === 'READY');
  // Grades with nothing in this exam need nothing done, so they share one line.
  const empty = grades.filter((line) => line.state === 'EMPTY');
  // Every CAS card prints its issue date; on an internal exam it is optional.
  const needsDate = kind === 'CAS' && Boolean(exam) && !exam.issueDate;
  // The exams to choose from stay while another one loads.
  const [exams, setExams] = useState(NONE);
  if (overview.data && overview.data.exams !== exams) setExams(overview.data.exams);

  // The year in the top bar is this exam's year. Another year chosen there
  // opens that year's own exam.
  const [seenYear, setSeenYear] = useState(yearId);
  if (yearId !== seenYear) {
    setSeenYear(yearId);
    if (exam?.academicYear !== yearId) setExamId('');
  }
  const shownExam = exam?.id || '';
  const shownYear = exam?.academicYear || '';
  useEffect(() => {
    if (!shownExam) return;
    setYearId(shownYear);
    // A refresh, or Back from another screen, returns to the exam on screen.
    window.history.replaceState(null, '', `?exam=${shownExam}`);
  }, [shownExam, shownYear, setYearId]);

  function openExam(id) {
    setExamId(id);
    setProblems({});
    setError('');
    setSuccess('');
  }

  async function publish(lines, partly = false) {
    const { published, refused } = await publishEach(lines, async (line) => {
      const result = await run(...source.publish(line, exam, { partly }));
      if (result.ok) overview.setData((data) => markPublished(data, [line.grade]));
      return result;
    }, setStep);
    setStep(null);
    setDialog(null);
    setError('');
    setProblems(refused);
    if (published.length) {
      setSuccess(t(
        `Published: ${published.join(', ')}. Students and parents have been told.`,
        `प्रकाशित भयो: ${published.join(', ')}। विद्यार्थी र अभिभावकलाई सूचना गयो।`,
      ));
    }
    overview.reload();
  }

  /** Something done to one grade. A refusal is shown on that grade's row. */
  async function change(line, request) {
    const result = await run(...request);
    setError('');
    setProblems(result.ok ? {} : { [line.grade]: result.error });
    return result;
  }

  async function remind(line) {
    const { ok, data } = await change(line, source.remind(line, exam));
    if (!ok) return;
    setSuccess(data.reminded.length
      ? t(`Reminded ${data.reminded.join(', ')}.`, `${data.reminded.join(', ')} लाई सम्झाइयो।`)
      : t(`${data.already.join(', ')} already got a reminder today.`, `${data.already.join(', ')} लाई आज सम्झाइसकिएको छ।`));
  }

  async function unpublish(line) {
    const { ok, data } = await change(line, source.unpublish(line, exam));
    setDialog(null);
    if (!ok) return;
    setSuccess(data?.followsCurrentStructure === false
      ? t(
        `${line.grade} unpublished. Some marks don't fit the current assessment structure, so it keeps the one it was published with. Correct them, then choose "Use current structure" in Manage Exams.`,
        `${line.grade} अप्रकाशित भयो। केही अङ्क हालको संरचनामा मिल्दैनन्। सच्याएपछि परीक्षा व्यवस्थापनमा "हालको संरचना प्रयोग" छान्नुहोस्।`,
      )
      : t(`${line.grade} unpublished. Its marks are open for changes.`, `${line.grade} अप्रकाशित भयो। अङ्क सच्याउन मिल्छ।`));
  }

  async function saveIssueDate(value) {
    const { ok } = await run(...source.issueDate(exam, value), { successMessage: t('Issue date saved.', 'जारी मिति सुरक्षित भयो।') });
    return ok;
  }

  return (
    <>
      <PageHeader
        eyebrow={kind === 'INTERNAL' ? t('Internal Exam', 'आन्तरिक परीक्षा') : undefined}
        title={t('Publish results', 'नतिजा प्रकाशन')}
        actions={<Link href={source.manage} className="btn btn-secondary max-sm:hidden"><ArrowLeft aria-hidden />{t('Manage Exams', 'परीक्षा व्यवस्थापन')}</Link>}
      />
      <Alert tone="danger">{error || overview.error}</Alert>
      <Alert tone="success">{success}</Alert>

      {(exam || exams.length > 1) && (
        <PublishExamBar
          key={shownExam}
          t={t}
          exam={exam}
          exams={exams}
          examId={examId}
          calendar={actor?.calendar}
          needsDate={needsDate}
          anyPublished={grades.some((line) => line.published)}
          pending={pending}
          onExam={openExam}
          onIssueDate={saveIssueDate}
        />
      )}

      {overview.loading ? <Card><Spinner label={t('Checking every grade…', 'सबै कक्षा जाँच हुँदैछ…')} /></Card>
        : !overview.error && (!exam || !grades.length) ? (
          <Card>
            {exam
              ? <EmptyState title={t('No students in this exam yet', 'यस परीक्षामा अझै विद्यार्थी छैनन्')} />
              : (
                <EmptyState
                  icon={CalendarDays}
                  title={t('No exam yet', 'अझै परीक्षा छैन')}
                  action={<Link href={source.manage} className="btn btn-primary">{t('Manage Exams', 'परीक्षा व्यवस्थापन')}</Link>}
                />
              )}
          </Card>
        ) : grades.length > 0 && (
          <Card>
            <ul className="divide-y divide-line">
              {grades.filter((line) => line.state !== 'EMPTY').map((line) => (
                <PublishGradeRow
                  key={line.grade}
                  t={t}
                  kind={kind}
                  line={line}
                  exam={exam}
                  problem={problems[line.grade]}
                  pending={pending}
                  onCheck={() => setDialog({ check: line })}
                  onRemind={() => remind(line)}
                  onUnpublish={() => setDialog({ unpublish: line })}
                />
              ))}
            </ul>
            {empty.length > 0 && (
              <p className={`text-sm text-muted ${empty.length < grades.length ? 'border-t border-line pt-3.5' : ''}`}>
                {nothingInExam(kind, t)}: {gradeRangeText(empty.map((line) => line.grade))}
              </p>
            )}
            {ready.length > 0 && !needsDate && (
              <div className="mt-3 flex justify-end border-t border-line pt-4">
                <Button className="max-sm:w-full" disabled={pending} onClick={() => setDialog({ ready: true })}>
                  <Send aria-hidden size={16} />
                  {t(`Publish ${ready.length} ready grade${ready.length === 1 ? '' : 's'}`, `तयार ${ready.length} कक्षा प्रकाशित गर्नुहोस्`)}
                </Button>
              </div>
            )}
          </Card>
        )}

      {dialog?.ready && (step || ready.length > 0) && (
        <PublishReadyDialog t={t} lines={ready} step={step} onCancel={() => setDialog(null)} onPublish={() => publish(ready)} />
      )}
      {dialog?.check && (
        <GradeCheck kind={kind} line={dialog.check} exam={exam} step={step} t={t} onCancel={() => setDialog(null)} onPublish={(partly) => publish([dialog.check], partly)} />
      )}
      {dialog?.unpublish && (
        <UnpublishDialog t={t} kind={kind} line={dialog.unpublish} examName={exam.name} year={exam.academicYear} pending={pending} onCancel={() => setDialog(null)} onConfirm={() => unpublish(dialog.unpublish)} />
      )}
    </>
  );
}

/** One grade's check, loaded fresh each time it opens and following live marks. */
function GradeCheck({ kind, line, exam, step, t, onCancel, onPublish }) {
  const source = PUBLISH_KINDS[kind];
  const path = source.check(line, exam);
  useState(() => invalidateCasQueryCache(path));
  const { data, error: loadError } = useCasQuery(path, { paused: Boolean(step) });
  const { run, pending, error } = useCasMutation();
  return (
    <PublishCheckDialog
      t={t}
      kind={kind}
      grade={line.grade}
      examName={exam.name}
      year={exam.academicYear}
      check={data}
      loadError={loadError}
      error={error}
      pending={pending}
      step={step}
      onNotAttempted={async (tick) => (await run(...source.notAttempted(line, exam, tick))).ok}
      onCancel={onCancel}
      onPublish={onPublish}
    />
  );
}
