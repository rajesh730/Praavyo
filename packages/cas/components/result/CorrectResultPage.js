'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, Save } from 'lucide-react';
import useIsPhone from '@pravyo/ui/useIsPhone';
import { useCas } from '../layout/CasLayout.js';
import { useCasMutation, useCasQuery } from '../../lib/client/useCas.js';
import { CORRECTION_KINDS, changeText, stillNeeded, subjectName } from '../../lib/client/cardCorrection.js';
import { PUBLISH_KINDS } from '../../lib/client/publishGrades.js';
import { Alert, Button, Card, EmptyState, PageHeader, Spinner } from '../ui/Kit.js';
import { CorrectionSaved, EarlierCorrections, SubjectEditor } from './CorrectionParts.js';

const REASONS = [['Took the exam later', 'पछि परीक्षा दिएको'], ['Mark typed wrongly', 'अङ्क गलत लेखिएको']];

/**
 * Correct a result: one student's published card, for CAS (`kind` 'CAS') or the
 * Internal Exam ('INTERNAL'). The school changes that student's marks and
 * writes why; the card stays published and only that family is told. `?report=`
 * names the card, from its Correct button in Published Results.
 */
export default function CorrectResultPage({ kind }) {
  const { t } = useCas();
  const report = useSearchParams().get('report') || '';
  // Works on the copy it opened: when somebody else corrected the card since, saving is refused.
  const { data: card, error, refreshing, reload } = useCasQuery(report ? CORRECTION_KINDS[kind].load(report) : null, { paused: true });

  return (
    <>
      <PageHeader
        eyebrow={kind === 'INTERNAL' ? t('Internal Exam', 'आन्तरिक परीक्षा') : undefined}
        title={t('Correct a result', 'नतिजा सच्याउनुहोस्')}
        description={card && [
          card.student.name, card.student.rollNumber && t(`Roll ${card.student.rollNumber}`, `रोल ${card.student.rollNumber}`), card.grade, card.exam.name,
        ].filter(Boolean).join('\u00a0· ')}
        actions={<Link href={PUBLISH_KINDS[kind].published} className="btn btn-secondary max-sm:hidden"><ArrowLeft aria-hidden />{t('Published Results', 'प्रकाशित नतिजा')}</Link>}
      />
      {error ? <Alert tone="danger">{error}</Alert>
        : !report ? <Card><EmptyState title={t('Choose the card to correct in Published Results.', 'सच्याउने नतिजा पत्र प्रकाशित नतिजामा छान्नुहोस्।')} /></Card>
          : !card ? <Card><Spinner label={t('Opening the card…', 'नतिजा पत्र खुल्दैछ…')} /></Card>
            // A corrected card opens as a new form.
            : <Correction key={card.corrections.length} kind={kind} card={card} reloading={refreshing} onReload={reload} />}
    </>
  );
}

function Correction({ kind, card, reloading, onReload }) {
  const { t } = useCas();
  const { save: requestFor, start, review } = CORRECTION_KINDS[kind];
  const { run, pending, error } = useCasMutation();
  const isPhone = useIsPhone();
  const editor = useRef(null);
  const [chosen, setChosen] = useState('');
  const [drafts, setDrafts] = useState({}); // subject id → its marks as typed
  const [reason, setReason] = useState('');
  const [saved, setSaved] = useState(null);
  const [outdated, setOutdated] = useState(false);

  const subject = card.subjects.find(({ id }) => id === chosen);
  const reviews = card.subjects.flatMap((row) => (drafts[row.id] && review(row, drafts[row.id])) || []);
  const still = stillNeeded({ reviews, reason }, t);
  const unsaved = !saved && (reviews.length > 0 || Boolean(reason.trim()));

  useEffect(() => {
    if (!unsaved) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsaved]);

  // On a phone the marks open below the subjects, out of sight.
  useEffect(() => {
    if (isPhone && chosen) editor.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [isPhone, chosen]);

  async function save() {
    const { ok, data, status } = await run(...requestFor(card.report, { reviews, reason: reason.trim(), corrections: card.corrections.length }));
    if (ok) {
      setSaved(data);
      window.scrollTo(0, 0);
    }
    // The card changed or was taken down meanwhile: only a fresh copy helps.
    setOutdated(status === 404 || status === 409);
  }

  if (saved) return <CorrectionSaved kind={kind} card={card} saved={saved} busy={reloading} onAgain={onReload} />;

  return (
    <>
      <fieldset disabled={pending} className="m-0 min-w-0 border-0 p-0">
        <Card title={t('Subject', 'विषय')}>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t('Subject', 'विषय')}>
            {card.subjects.map((row) => {
              const to = reviews.find(({ id }) => id === row.id)?.to.grade;
              return (
                <button key={row.id} type="button" className={`btn btn-sm ${row.id === chosen ? 'btn-primary' : 'btn-secondary'}`} aria-pressed={row.id === chosen} onClick={() => setChosen(row.id)}>
                  {subjectName(row, t)} <span className="font-normal opacity-80">{row.grade ?? '-'}{to && to !== row.grade ? ` → ${to}` : ''}</span>
                </button>
              );
            })}
          </div>
        </Card>

        {subject && (
          <div ref={editor} className="scroll-mt-20">
            <Card title={subjectName(subject, t)}>
              <SubjectEditor
                key={subject.id} kind={kind} card={card} subject={subject}
                draft={drafts[subject.id] ?? start(subject)}
                onChange={(draft) => setDrafts((all) => ({ ...all, [subject.id]: draft }))}
              />
            </Card>
          </div>
        )}

        <Card title={t('Reason', 'कारण')}>
          <div className="mb-2.5 flex flex-wrap gap-2">
            {REASONS.map(([english, nepali]) => (
              <Button key={english} variant="secondary" className="btn-sm" onClick={() => setReason(t(english, nepali))}>{t(english, nepali)}</Button>
            ))}
          </div>
          <textarea
            className="w-full" rows={2} maxLength={300} value={reason}
            aria-label={t('Reason', 'कारण')} placeholder={t('Or write it yourself', 'वा आफैँ लेख्नुहोस्')}
            onChange={(event) => setReason(event.target.value)}
          />
          <p className="mt-2 text-sm text-muted">
            {t('Only the school sees the reason.', 'कारण विद्यालयले मात्र देख्छ।')}{' '}
            {t(
              `Only ${card.student.name} and their parents get an alert. The other cards stay as they are.`,
              `${card.student.name} र अभिभावकलाई मात्र सूचना जान्छ। अरूको नतिजा पत्र यथावत् रहन्छ।`,
            )}
          </p>
        </Card>
      </fieldset>

      <Alert tone="danger">
        {error && <>{error} {outdated && <button type="button" className="font-semibold underline" onClick={onReload}>{t('Load again', 'फेरि लोड गर्नुहोस्')}</button>}</>}
      </Alert>
      <div className="action-bar mb-[var(--section-gap)]">
        <p className={`min-w-0 flex-1 text-sm ${still ? 'text-muted' : 'font-semibold text-ink'}`} aria-live="polite">
          {still || reviews.map((row) => changeText(row, t)).join('\u00a0· ')}
        </p>
        <Button onClick={save} disabled={Boolean(still) || pending}>
          <Save size={16} aria-hidden /> {pending ? t('Saving…', 'सुरक्षित हुँदैछ…') : t('Save correction', 'सच्याइ सुरक्षित गर्नुहोस्')}
        </Button>
      </div>

      <EarlierCorrections corrections={card.corrections} />
    </>
  );
}
