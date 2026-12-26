'use client';

import { useState } from 'react';
import { ChevronRight, CircleCheck } from 'lucide-react';
import { formatDate } from '@pravyo/core/nepaliDate';
import { useCas } from '../layout/CasLayout.js';
import { changeText } from '../../lib/client/cardCorrection.js';
import { cellText, columnName, examPart, invalidCells, isNotAttempted, setNotAttempted, typeCell, typingProblem } from '../../lib/client/markCells.js';
import { PUBLISH_KINDS } from '../../lib/client/publishGrades.js';
import ScoreRows from '../assessment/ScoreRows.js';
import ScreenLink from '../navigation/ScreenLink.js';
import { gpaText } from '../report/reportText.js';
import { DialogTick } from '../ui/Dialog.js';
import { Button, Card } from '../ui/Kit.js';

/**
 * The parts of the Correct a result screen: one subject's marks, the corrected
 * card, and the earlier corrections. A subject's `draft` is the one its kind
 * keeps in cardCorrection.js, and `onChange` gets it back changed.
 */
export function SubjectEditor({ kind, ...subject }) {
  return kind === 'CAS' ? <CasEditor {...subject} /> : <InternalEditor {...subject} />;
}

/** The book's scores, theme by theme. */
function CasEditor({ card, subject, draft, onChange }) {
  const { t } = useCas();
  const { notAttempted, scores } = draft;
  return (
    <>
      <NotAttemptedTick checked={notAttempted} onChange={(ticked) => onChange({ ...draft, notAttempted: ticked })} />
      {!notAttempted && subject.pages.map(({ themeKey, titleEn, titleNe, rows }) => {
        const title = t(titleEn, titleNe) || titleEn || titleNe;
        const scored = rows.filter(({ outcome }) => scores[outcome].regularLevel != null).length;
        return (
          // Open from the start when a score was missing, or when it is the only theme.
          <details key={themeKey} open={subject.pages.length === 1 || rows.some((row) => row.acceptedLevel == null)} className="group mt-3 rounded-card border border-line">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm">
              <ChevronRight size={16} aria-hidden className="shrink-0 text-muted transition-transform group-open:rotate-90" />
              <span className="min-w-0 flex-1 font-semibold text-ink">{title}</span>
              <span className="tabular-nums text-muted">{scored}/{rows.length}</span>
            </summary>
            {/* Narrower than in the mark book, so a laptop shows every column. */}
            <div className="border-t border-line p-3 [--cas-book-min:55rem] sm:p-0">
              <ScoreRows
                rows={rows} draft={scores} year={card.year} today={card.today} caption={title}
                onScore={(outcome, score) => onChange({ ...draft, scores: { ...scores, [outcome]: score } })}
              />
            </div>
          </details>
        );
      })}
    </>
  );
}

/** The written paper and the internal marks, a box each. NG closes the exam's own boxes. */
function InternalEditor({ subject, draft: typed, onChange }) {
  const { t } = useCas();
  const [tooHigh, setTooHigh] = useState(null);
  const { entry, columns } = subject;
  const notAttempted = isNotAttempted(subject, entry, typed);
  const invalid = invalidCells(subject, typed);
  const nameOf = ({ label }) => columnName(label, t);

  function type(column, text) {
    const problem = typingProblem(subject, column, text);
    setTooHigh(problem === 'high' ? column : null);
    if (!problem) onChange(typeCell(subject, entry, typed, column, text));
  }

  return (
    <>
      <NotAttemptedTick checked={notAttempted} onChange={(ticked) => onChange(setNotAttempted(subject, entry, typed, ticked))} />
      <div className="mt-4 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
        {columns.map((column) => {
          const closed = notAttempted && column.part === examPart(subject);
          const wrong = invalid.includes(column.key);
          return (
            <label key={column.key} className="block sm:w-36">
              <span className="label">{nameOf(column)} / {column.fullMarks}</span>
              <input
                inputMode="decimal" autoComplete="off" disabled={closed} aria-invalid={wrong}
                className={`w-full text-center text-base font-medium tabular-nums ${wrong ? 'border-danger bg-danger-soft text-danger' : ''}`}
                value={closed ? '' : cellText(subject, entry, typed, column)}
                onChange={(event) => type(column, event.target.value.trim())}
              />
            </label>
          );
        })}
      </div>
      {tooHigh && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {t(`${nameOf(tooHigh)}: the mark can't be more than ${tooHigh.fullMarks}.`, `${nameOf(tooHigh)}: अङ्क ${tooHigh.fullMarks} भन्दा बढी हुन सक्दैन।`)}
        </p>
      )}
    </>
  );
}

function NotAttemptedTick({ checked, onChange }) {
  const { t } = useCas();
  return <DialogTick checked={checked} onChange={onChange}>{t("Didn't attempt (NG)", 'परीक्षा नदिएको (NG)')}</DialogTick>;
}

/** What a correction changed on the card, a line each. */
function Changes({ changes, gpa }) {
  const { t } = useCas();
  return (
    <>
      {changes.map((change) => <p key={change.subject} className="text-ink">{changeText(change, t)}</p>)}
      {gpa.from !== gpa.to && <p className="text-ink">GPA: {gpaText(gpa.from)} → {gpaText(gpa.to)}</p>}
    </>
  );
}

/** After saving: what changed, and where to go next. */
export function CorrectionSaved({ kind, card: { student, grade, exam, year }, saved, busy = false, onAgain }) {
  const { t } = useCas();
  return (
    <Card>
      <p role="status" className="flex items-center gap-2 text-base font-semibold text-ink">
        <CircleCheck size={20} aria-hidden className="shrink-0 text-success" />
        {t(`${student.name}'s card is corrected`, `${student.name} को नतिजा पत्र सच्याइयो`)}
      </p>
      <div className="mt-2 space-y-0.5 text-sm"><Changes {...saved} /></div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" disabled={busy} onClick={onAgain}>{t('Correct another mark', 'अर्को अङ्क सच्याउनुहोस्')}</Button>
        <ScreenLink to={PUBLISH_KINDS[kind].screens.published({ grade, exam: exam.id }, student.id)} year={year.id} className="btn btn-primary">
          {t('See the card', 'नतिजा पत्र हेर्नुहोस्')}
        </ScreenLink>
      </div>
    </Card>
  );
}

/** The card's history, newest first; nothing when it was never corrected. */
export function EarlierCorrections({ corrections }) {
  const { t, lang, actor } = useCas();
  if (!corrections.length) return null;
  return (
    <Card title={t('Earlier corrections', 'यसअघि सच्याइएका')}>
      <ul className="m-0 list-none divide-y divide-line p-0">
        {corrections.map(({ id, at, reason, byName, ...change }) => (
          <li key={id} className="py-2.5 text-sm first:pt-0 last:pb-0">
            <Changes {...change} />
            <p className="mt-0.5 text-muted">{[formatDate(at, actor?.calendar, { lang }), reason, byName].filter(Boolean).join('\u00a0· ')}</p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
