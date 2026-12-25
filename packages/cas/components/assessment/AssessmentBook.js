'use client';

import { useEffect, useRef, useState } from 'react';
import { Save as FaSave } from 'lucide-react';
import { useCasMutation } from '../../lib/client/useCas.js';
import { acceptedRowLevel, summariseRows } from '../../lib/client/sheetTotals.js';
import { scoresOf, statusOfLevel } from '../../lib/client/scoreDraft.js';
import useIsPhone from '@pravyo/ui/useIsPhone';
import { Card, Button, Alert } from '../ui/Kit.js';
import ScoreRows from './ScoreRows.js';
import LockedMarks from '../result/LockedMarks.js';
import { useCas } from '../layout/CasLayout.js';
import { bookLanguage, nepaliDigits, rowsHaveTools } from '../book/BookTableParts.js';

/** Draft key of the page's one theme remark (outcome keys are ObjectIds). */
const THEME_REMARK = '_themeRemark';

function makeDraft(sheet) {
  return {
    ...scoresOf(sheet.rows),
    [THEME_REMARK]: { text: sheet.themeRemarks || '', revision: sheet.themeRemarksRevision ?? 0 },
  };
}

export default function AssessmentBook({
  sheet,
  t,
  cachedDraft,
  onDraftChange,
  onSavingChange,
  onSaved,
  // Opens the next student; absent on the last one.
  onNext,
}) {
  const isPhone = useIsPhone();
  const { run, pending, error, success, setError, setSuccess } = useCasMutation();
  const [draft, setDraft] = useState(() => ({ ...makeDraft(sheet), ...cachedDraft }));
  const draftRef = useRef(draft);
  const baseRef = useRef(makeDraft(sheet));
  const [remoteUpdate, setRemoteUpdate] = useState(false);
  const { lang: casLang, api } = useCas();
  const { lang, label, number, pick } = bookLanguage(casLang);
  const pageTotals = summariseRows(sheet.rows, draft);
  // Grades 6-10 have no agreed result rule yet: obtained marks only.
  const totals = sheet.resultAvailable === false
    ? { ...pageTotals, percent: null, grade: null }
    : pageTotals;
  const disabled = sheet.locked || !sheet.canRecord || pending;
  const dirty = JSON.stringify(draft) !== JSON.stringify(makeDraft(sheet));
  const acceptedNow = (row) => acceptedRowLevel(row, draft[row.outcome]);
  const needsSupport = sheet.rows.filter((row) => statusOfLevel(acceptedNow(row)) === 'needs');
  const mayReassess = sheet.rows.filter((row) => statusOfLevel(acceptedNow(row)) === 'support');
  const assessedRows = sheet.rows.filter((row) => acceptedNow(row) != null);
  // The table has one more column when some outcome in this theme names a tool.
  const showTools = rowsHaveTools(sheet.rows);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    const nextBase = makeDraft(sheet);
    const changedOnServer = JSON.stringify(nextBase) !== JSON.stringify(baseRef.current);
    if (!changedOnServer) return;
    const hasLocalEdits = JSON.stringify(draftRef.current) !== JSON.stringify(baseRef.current);
    baseRef.current = nextBase;
    if (hasLocalEdits) {
      setRemoteUpdate(true);
      return;
    }
    setDraft(nextBase);
    onDraftChange(null);
    setRemoteUpdate(false);
  }, [sheet, onDraftChange]);

  useEffect(() => {
    if (!dirty) return undefined;
    const protectDraft = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', protectDraft);
    return () => window.removeEventListener('beforeunload', protectDraft);
  }, [dirty]);

  /** One outcome's scores, or the theme remark, with what was typed in it. */
  function update(key, value) {
    const next = { ...draft, [key]: value };
    setDraft(next);
    // Nothing left to save: the page forgets this draft.
    onDraftChange(JSON.stringify(next) === JSON.stringify(makeDraft(sheet)) ? null : next);
    setSuccess('');
    setError('');
  }

  async function save(event) {
    event.preventDefault();
    if (disabled || !dirty) return;
    const thenNext = event.nativeEvent.submitter?.value === 'next';
    onSavingChange(true);
    try {
      const result = await run(api.cas('/sheet'), {
        method: 'POST',
        body: {
          academicYear: sheet.year.id,
          exam: sheet.exam.id,
          grade: sheet.grade,
          subject: sheet.subject.id,
          themeKey: sheet.theme.key,
          student: sheet.student.id,
          rows: sheet.rows.map((row) => ({ outcome: row.outcome, ...draft[row.outcome] })),
          themeRemarks: draft[THEME_REMARK]?.text ?? '',
          themeRemarksRevision: draft[THEME_REMARK]?.revision ?? 0,
        },
      }, {
        successMessage: t(
          'Saved.',
          'सुरक्षित भयो।',
        ),
      });
      if (result.ok) {
        const savedDraft = makeDraft(result.data.sheet);
        baseRef.current = savedDraft;
        setDraft(savedDraft);
        setRemoteUpdate(false);
        onSaved(result.data.sheet);
        if (thenNext) onNext?.();
      }
    } finally {
      onSavingChange(false);
    }
  }

  /** Say the student didn't attempt this subject, which makes it NG, or take it back. */
  async function setNotAttempted(notAttempted) {
    onSavingChange(true);
    try {
      const result = await run(api.cas('/not-attempted'), {
        method: 'POST',
        body: {
          academicYear: sheet.year.id,
          exam: sheet.exam.id,
          grade: sheet.grade,
          student: sheet.student.id,
          subjects: [sheet.subject.id],
          notAttempted,
        },
      });
      if (result.ok) onSaved({ ...sheet, notAttempted });
    } finally {
      onSavingChange(false);
    }
  }

  const lockedNotice = sheet.locked && (
    <LockedMarks kind="CAS" grade={sheet.grade} exam={sheet.exam.id} student={sheet.student.id} />
  );

  // Marks typed here but not saved yet stay on screen: saving them clears the NG.
  if (sheet.notAttempted && !dirty) {
    return (
      <>
        {lockedNotice}
        <Card>
          <p className="font-semibold text-ink">
            {t(
              `${sheet.student.name} didn't attempt ${sheet.subject.titleEn} in this exam: NG`,
              `${sheet.student.name} ले यस परीक्षामा ${sheet.subject.titleNe || sheet.subject.titleEn} दिएन: NG`,
            )}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {onNext && <Button onClick={onNext} disabled={pending}>{t('Next student', 'अर्को विद्यार्थी')}</Button>}
            {sheet.canRecord && !sheet.locked && (
              <Button variant="secondary" disabled={pending} onClick={() => setNotAttempted(false)}>
                {t('Enter marks instead', 'बरु अङ्क भर्नुहोस्')}
              </Button>
            )}
          </div>
          {error && <Alert tone="danger">{error}</Alert>}
        </Card>
      </>
    );
  }

  return (
    <form onSubmit={save}>
      {lockedNotice}
      {!sheet.canRecord && !sheet.locked && (
        <Alert tone="info">
          {t(
            'You have read-only access. A school administrator can record assessments.',
            'तपाईंले अभिलेख हेर्न सक्नुहुन्छ। विद्यालय प्रशासकले मूल्याङ्कन भर्न सक्छन्।',
          )}
        </Alert>
      )}
      {remoteUpdate && (
        <Alert tone="warning">
          {t(
            'Another assigned teacher saved changes to this page. Your unsaved entries are preserved, but reload before saving if you need to review their changes.',
            'Another assigned teacher saved changes to this page. Your unsaved entries are preserved, but reload before saving if you need to review their changes.',
          )}
        </Alert>
      )}
      {!disabled && !sheet.subjectMarked && !dirty && (
        <div className="mb-3 flex justify-end">
          <Button variant="secondary" className="btn-sm" onClick={() => setNotAttempted(true)}>
            {t("Didn't attempt (NG)", 'परीक्षा नदिएको (NG)')}
          </Button>
        </div>
      )}
      <Card className={isPhone ? 'cas-book !border-0 !bg-transparent !p-0 !shadow-none' : 'cas-book'}>
        {!isPhone && <div className="cas-book-identity">
          <strong>{sheet.student.name}</strong>
          <span>
            {t('Roll', 'रोल')} {sheet.student.rollNumber || '—'}&nbsp;· {sheet.grade}&nbsp;·{' '}
            {pick(sheet.subject.titleEn, sheet.subject.titleNe)}&nbsp;· {sheet.year.label}
          </span>
        </div>}
        {/* On a phone the student and theme are already named right above. */}
        {!isPhone && <div className="cas-book-heading" lang={lang}>
          <h2>
            {label('Theme', 'थिम')} {number(sheet.theme.sequence || 1)} :{' '}
            {pick(sheet.theme.titleEn, sheet.theme.titleNe)}
          </h2>
          {sheet.theme.workingHours != null && (
            <span>
              {label('Working hours', 'कार्य घण्टा')} : {number(sheet.theme.workingHours)}
            </span>
          )}
        </div>}
        {!isPhone && <p className="cas-book-date-note">
          {t(
            'Choosing a score fills today’s date. Click a date to change it.',
            'अङ्क छानेपछि आजको मिति आफैँ भरिन्छ। बदल्न मितिमा थिच्नुहोस्।',
          )}
        </p>}
        {(!isPhone || assessedRows.length > 0) && <div className={`cas-book-recommendation ${
          needsSupport.length ? 'cas-book-recommendation-warn' : assessedRows.length ? 'cas-book-recommendation-ok' : ''
        }`}>
          <strong>{t('Reassessment recommendation', 'पुनः मूल्याङ्कन सुझाव')}</strong>
          {needsSupport.length ? (
            <span>
              {t(
                `Give extra support and reassess row ${needsSupport.map((row) => row.serial).join(', ')}.`,
                `पङ्क्ति ${needsSupport.map((row) => nepaliDigits(row.serial)).join(', ')} मा थप सहयोग दिई पुनः मूल्याङ्कन गर्नुहोस्।`,
              )}
            </span>
          ) : mayReassess.length ? (
            <span>
              {t(
                `No row needs reassessment. Row ${mayReassess.map((row) => row.serial).join(', ')} scored 3 and may be reassessed.`,
                `पुनः मूल्याङ्कन अनिवार्य छैन। पङ्क्ति ${mayReassess.map((row) => nepaliDigits(row.serial)).join(', ')} मा ३ आएकाले चाहेमा पुनः मूल्याङ्कन गर्न सकिन्छ।`,
              )}
            </span>
          ) : assessedRows.length ? (
            <span>
              {t(
                'Rows scored 4 are complete and are not reassessed.',
                'स्तर ४ भएका पङ्क्ति पूरा भएका छन्, पुनः मूल्याङ्कन हुँदैन।',
              )}
            </span>
          ) : (
            <span>
              {t(
                'Choose a score to generate today’s assessment date.',
                'अङ्क छानेपछि आजको मिति आफैँ आउँछ।',
              )}
            </span>
          )}
        </div>}
        <ScoreRows
          rows={sheet.rows}
          draft={draft}
          year={sheet.year}
          today={sheet.today}
          disabled={disabled}
          onScore={update}
          caption={<>
            {sheet.student.name} — {pick(sheet.subject.titleEn, sheet.subject.titleNe)} —{' '}
            {pick(sheet.theme.titleEn, sheet.theme.titleNe)}
          </>}
          footer={(
            <tfoot>
              <tr>
                <td colSpan={3}>
                  {label('Total learning outcomes', 'जम्मा सिकाइ उपलब्धि सङ्ख्या')} ={' '}
                  {number(totals.outcomeCount)} ({label('theme full marks', 'थिमगत पूर्णाङ्क')} ={' '}
                  {number(totals.outcomeCount)} × {number(4)} = {number(totals.fullMarks)})
                </td>
                <th colSpan={showTools ? 4 : 3} scope="row">{label('Total obtained', 'जम्मा प्राप्ताङ्क')}</th>
                <td className="cas-book-total">{totals.assessedCount ? number(totals.obtained) : '—'}</td>
              </tr>
              <tr>
                <td colSpan={3}>{label("Parent's signature :", 'अभिभावकको दस्तखत :')}</td>
                <th colSpan={showTools ? 4 : 3} scope="row">{label('Achievement percentage', 'उपलब्धि प्रतिशत')}</th>
                <td className="cas-book-total">
                  {totals.percent === null ? '—' : number(totals.percent.toFixed(2))}
                </td>
              </tr>
              <tr>
                <td colSpan={3}>{label("Teacher's signature and date :", 'शिक्षकको दस्तखत र मिति :')}</td>
                <th colSpan={showTools ? 4 : 3} scope="row">{label('Grade', 'ग्रेड')}</th>
                <td className="cas-book-total">{totals.grade || '—'}</td>
              </tr>
            </tfoot>
          )}
        />
        {isPhone && (
          <dl className="mt-3 grid grid-cols-3 divide-x divide-line rounded-card border border-line bg-surface text-center">
            {[
              [label('Obtained', 'प्राप्ताङ्क'), totals.assessedCount ? `${number(totals.obtained)} / ${number(totals.fullMarks)}` : '—'],
              [label('Percent', 'प्रतिशत'), totals.percent === null ? '—' : `${number(totals.percent.toFixed(2))}%`],
              [label('Grade', 'ग्रेड'), totals.grade || '—'],
            ].map(([name, value]) => (
              <div key={name} className="px-2 py-3">
                <dt className="text-xs text-muted">{name}</dt>
                <dd className="m-0 mt-0.5 font-semibold tabular-nums text-ink">{value}</dd>
              </div>
            ))}
          </dl>
        )}
        <label className="cas-book-theme-remarks" lang={lang}>
          <span>{label('Theme remarks', 'थिमगत कैफियत')}</span>
          <textarea
            className="input"
            rows={3}
            value={draft[THEME_REMARK]?.text ?? ''}
            disabled={disabled}
            maxLength={1000}
            placeholder={t(
              'One remark for this whole theme (optional)',
              'यो पूरै थिमका लागि एउटा कैफियत (ऐच्छिक)',
            )}
            onChange={(event) => update(THEME_REMARK, { ...draft[THEME_REMARK], text: event.target.value })}
          />
        </label>
        <div className="cas-book-actions action-bar">
          {onNext && (dirty || pending) ? (
            <>
              <Button type="submit" name="then" value="next" disabled={disabled} className="max-lg:order-2 max-lg:flex-1">
                <FaSave aria-hidden="true" />
                {pending ? t('Saving...', 'सुरक्षित हुँदै...') : t('Save & next student', 'सुरक्षित गरी अर्को')}
              </Button>
              <Button type="submit" variant="secondary" disabled={disabled}>{t('Save', 'सुरक्षित')}</Button>
            </>
          ) : (
            <>
              <Button type="submit" disabled={disabled || !dirty} className="max-lg:order-2">
                <FaSave aria-hidden="true" />
                {pending ? t('Saving...', 'सुरक्षित हुँदै...') : t('Save', 'सुरक्षित गर्नुहोस्')}
              </Button>
              {onNext && <Button variant="secondary" onClick={onNext} className="max-lg:order-3">{t('Next student', 'अर्को विद्यार्थी')}</Button>}
            </>
          )}
          <p className={dirty ? 'max-lg:hidden' : 'min-w-0 flex-1'}>
            {t(
              `${totals.assessedCount} of ${totals.outcomeCount} outcomes assessed`,
              `${nepaliDigits(totals.outcomeCount)} मध्ये ${nepaliDigits(totals.assessedCount)} मूल्याङ्कन भयो`,
            )}
            {totals.assessedCount > 0 && totals.assessedCount < totals.outcomeCount && (
              <span className="block">
                {t(
                  'Percentage is based on assessed outcomes only.',
                  'प्रतिशत मूल्याङ्कन भएका उपलब्धिमा मात्र आधारित छ।',
                )}
              </span>
            )}
          </p>
        </div>
        {sheet.rows.some((row) => row.regularLevel != null) && !sheet.locked && (
          <p className="cas-book-date-note">
            {t(
              'Entered a wrong score? Change it, or choose “—” to clear it, then send again. Scores can be corrected until the result is published. The obtained total uses the higher score between regular assessment and reassessment.',
              'गलत अङ्क भर्नुभयो? सच्याउनुहोस् वा “—” छानेर हटाउनुहोस्, अनि फेरि पठाउनुहोस्। नतिजा प्रकाशित नभएसम्म अङ्क सच्याउन सकिन्छ। प्राप्ताङ्कमा नियमित मूल्याङ्कन र पुनः मूल्याङ्कनमध्ये ठूलो अङ्क प्रयोग हुन्छ।',
            )}
          </p>
        )}
        {error && <Alert tone="danger">{error}</Alert>}
        {success && <Alert tone="success">{success}</Alert>}
      </Card>
    </form>
  );
}
