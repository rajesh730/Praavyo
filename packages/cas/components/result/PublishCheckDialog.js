'use client';

import { useState } from 'react';
import { Send, TriangleAlert } from 'lucide-react';
import { columnName } from '../../lib/client/markCells.js';
import { PUBLISH_KINDS, stillMissing } from '../../lib/client/publishGrades.js';
import ScreenLink from '../navigation/ScreenLink.js';
import { Alert, Button, Spinner } from '../ui/Kit.js';
import Dialog, { DialogButtons, DialogTick } from '../ui/Dialog.js';
import CreditHoursNotice from './CreditHoursNotice.js';
import { PublishProgress, alertsAndLock, resultsChecked } from './PublishDialogs.js';

/**
 * One grade's check before its results go out, opened from Publish results, for
 * CAS and the Internal Exam. A result always goes out for the WHOLE grade, so
 * every student needs marks in every subject. What is missing is listed here:
 * a subject opens its mark book, and "Didn't attempt" makes it NG for a student
 * who missed the exam (owner, 2026-12-23). A missing mark is never filled in.
 *
 * `check` is the server's own check, and its `state` decides what is possible.
 * `onNotAttempted({ student, subjects, notAttempted })` resolves to whether it
 * was saved. `onPublish(partly)` publishes; `partly` accepts CAS subjects with
 * only some of their marks. `step` is set while the grade is going out.
 */
export default function PublishCheckDialog({ t, kind, grade, examName, year, check, loadError, error, pending = false, step = null, onNotAttempted, onCancel, onPublish }) {
  const [confirmed, setConfirmed] = useState(false);
  // The last student marked "Didn't attempt", kept for Undo.
  const [last, setLast] = useState(null);
  const { screens } = PUBLISH_KINDS[kind];
  const missing = stillMissing(check?.missing, last);
  const missingStudents = byStudent(missing).length;
  const partly = check?.state === 'PARTLY';
  const blocker = blockerOf(check, kind, t);
  const ready = Boolean(check) && !blocker && (partly || check.state === 'READY');

  async function mark(tick, notAttempted) {
    const saved = await onNotAttempted({ student: tick.student, subjects: tick.subjects, notAttempted });
    if (saved) setLast(notAttempted ? tick : null);
  }

  if (step) return <Dialog title={grade}><PublishProgress t={t} step={step} /></Dialog>;
  return (
    <Dialog wide title={ready ? t(`Publish ${grade}?`, `${grade} को नतिजा प्रकाशित गर्ने?`) : grade}>
      <p className="mt-1 text-sm text-muted">{examName}</p>
      {loadError ? <div className="mt-4"><Alert tone="danger">{loadError}</Alert></div>
        : !check ? <div className="mt-4"><Spinner label={t('Checking every student’s marks…', 'सबै विद्यार्थीको अङ्क जाँच हुँदैछ…')} /></div>
          : (
            <>
              {error && <div className="mt-3"><Alert tone="danger">{error}</Alert></div>}
              {/* Everything still to do, together, so the school goes back once. */}
              {blocker && <div className="mt-3"><Alert tone="info">{blocker}</Alert></div>}
              <div className="mt-3 empty:hidden"><CreditHoursNotice subjects={check.needsCreditHours} t={t} /></div>

              {missing.length > 0 && (
                <section className="mt-3 rounded-control border border-warning-line bg-warning-soft p-3">
                  <p className="flex items-start gap-2 font-semibold text-ink">
                    <TriangleAlert aria-hidden className="mt-0.5 shrink-0 text-warning" size={16} />
                    {partly
                      ? t(`${students(missingStudents)} only some of their marks.`, `${missingStudents} विद्यार्थीको केही अङ्क मात्र भरिएको छ।`)
                      : t(`Marks are missing for ${missingStudents} student${missingStudents === 1 ? '' : 's'}.`, `${missingStudents} विद्यार्थीको अङ्क छुटेको छ।`)}
                  </p>
                  <p className="mt-1 text-sm text-muted">
                    {partly
                      ? t('Enter the rest, or publish with the marks entered.', 'बाँकी अङ्क भर्नुहोस्, वा भरिएका अङ्कले प्रकाशित गर्नुहोस्।')
                      : t('Enter them first. If a student missed the exam, tap "Didn\'t attempt": that subject becomes NG.', 'पहिले अङ्क भर्नुहोस्। विद्यार्थीले परीक्षा नदिएको भए "परीक्षा नदिएको" थिच्नुहोस्: त्यो विषय NG हुन्छ।')}
                  </p>
                  <MissingList t={t} missing={missing} subjects={check.subjects} pending={pending} marksOf={(row) => screens.marks(check, row)} year={year} onMark={(rows) => mark(tickOf(rows, t), true)} />
                </section>
              )}

              {last && (
                <p className="mt-3 text-sm text-ink" role="status">
                  {t(`${last.name}: ${last.label} is now NG.`, `${last.name}: ${last.label} अब NG भयो।`)}{' '}
                  <button type="button" className="font-semibold text-brand underline" disabled={pending} onClick={() => mark(last, false)}>{t('Undo', 'पहिलेजस्तै')}</button>
                </p>
              )}

              {ready && (
                <>
                  <p className="mt-3 text-sm text-ink">
                    {check.alreadyPublished > 0
                      ? t(`${check.alreadyPublished} cards are already published. These ${check.toPublish} go out now.`, `${check.alreadyPublished} नतिजा पत्र प्रकाशित भइसके। अहिले यी ${check.toPublish} जान्छन्।`)
                      : t(`All ${check.toPublish} cards go out together.`, `सबै ${check.toPublish} नतिजा पत्र एकैपटक जान्छन्।`)}{' '}
                    {alertsAndLock(t)}{' '}
                    <ScreenLink to={screens.cards(check)} year={year} className="font-semibold text-brand underline">{t('See the cards', 'नतिजा पत्र हेर्नुहोस्')}</ScreenLink>
                  </p>
                  <DialogTick checked={confirmed} onChange={setConfirmed}>
                    {partly ? t('Publish with the marks entered.', 'भरिएका अङ्कले प्रकाशित गर्नुहोस्।') : resultsChecked(t)}
                  </DialogTick>
                </>
              )}
            </>
          )}

      <DialogButtons>
        <Button variant="secondary" onClick={onCancel}>{ready ? t('Cancel', 'रद्द गर्नुहोस्') : t('Close', 'बन्द गर्नुहोस्')}</Button>
        {ready && (
          <Button disabled={!confirmed || pending} onClick={() => onPublish(partly)}>
            <Send aria-hidden size={14} />
            {t(`Publish ${check.toPublish} result${check.toPublish === 1 ? '' : 's'}`, `${check.toPublish} नतिजा प्रकाशित गर्नुहोस्`)}
          </Button>
        )}
      </DialogButtons>
    </Dialog>
  );
}

const students = (count) => (count === 1 ? '1 student has' : `${count} students have`);

/** What stops the grade whatever its marks are. */
function blockerOf(check, kind, t) {
  if (!check) return '';
  if (check.state === 'EMPTY') return nothingInExam(kind, t);
  if (check.state === 'PUBLISHED') return t('Every student in this grade is already published.', 'यस कक्षाका सबै विद्यार्थीको नतिजा प्रकाशित भइसकेको छ।');
  // Every CAS card prints its issue date; on an internal exam it is optional.
  if (kind === 'CAS' && !check.issueDate) return t('Set the issue date for this exam first.', 'पहिले यस परीक्षाको जारी मिति राख्नुहोस्।');
  return '';
}

export const nothingInExam = (kind, t) => (kind === 'CAS'
  ? t('No themes in this exam', 'यस परीक्षामा थिम छैन')
  : t('No subjects in this exam', 'यस परीक्षामा विषय छैन'));

const subjectName = (row, t) => t(row.subjectEn, row.subjectNe) || row.subjectEn;
const tickOf = (rows, t) => ({ student: rows[0].student, name: rows[0].name, subjects: rows.map((row) => row.subject), label: rows.map((row) => subjectName(row, t)).join(', ') });

/** What one subject still lacks. */
function missingText(row, t) {
  if (!row.assessed) return t('no marks', 'अङ्क छैन');
  if (row.parts) {
    const parts = row.parts.map((label) => columnName(label, t)).join(', ');
    return t(`${parts} missing`, `${parts} बाँकी`);
  }
  return t(`${row.assessed} of ${row.outcomes} outcomes`, `${row.outcomes} मध्ये ${row.assessed}`);
}

/** Each student with the subjects still missing, and who enters them. */
function MissingList({ t, missing, subjects, pending, marksOf, year, onMark }) {
  const teachers = new Map(subjects.map((subject) => [subject.id, subject.teachers.map(({ name }) => name).join(', ')]));
  return (
    <ul className="mt-3 max-h-72 divide-y divide-line overflow-auto rounded-control border border-line bg-surface text-sm">
      {byStudent(missing).map((rows) => {
        const { student, name, rollNumber, section } = rows[0];
        // "Didn't attempt" is about the written exam, so only while that is blank.
        const notSat = rows.filter((row) => !row.assessed || row.examBlank);
        return (
          <li key={student} className="px-3 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0">
                <span className="font-semibold text-ink">{name}</span>
                <span className="ml-2 text-xs text-muted">
                  {t('Roll', 'रोल')} {rollNumber || '—'}{section ? `\u00a0· ${t('Section', 'सेक्सन')} ${section}` : ''}
                </span>
              </p>
              {notSat.length > 1 && (
                <Button variant="secondary" className="btn-sm" disabled={pending} onClick={() => onMark(notSat)}>
                  {t(`Didn't attempt all ${notSat.length}`, `${notSat.length} वटै परीक्षा नदिएको`)}
                </Button>
              )}
            </div>
            {rows.map((row) => (
              <div key={row.subject} className="mt-1.5 flex min-h-8 items-center justify-between gap-2">
                <p className="min-w-0 text-muted">
                  <ScreenLink to={marksOf(row)} year={year} className="font-medium text-brand underline">{subjectName(row, t)}</ScreenLink>
                  {[missingText(row, t), teachers.get(row.subject)].filter(Boolean).map((text) => `\u00a0· ${text}`)}
                </p>
                {notSat.includes(row) && (
                  <Button variant="secondary" className="btn-sm shrink-0" disabled={pending} aria-label={t(`${name} didn't attempt ${row.subjectEn}`, `${name} ले ${subjectName(row, t)} को परीक्षा दिएन`)} onClick={() => onMark([row])}>
                    {t("Didn't attempt", 'परीक्षा नदिएको')}
                  </Button>
                )}
              </div>
            ))}
          </li>
        );
      })}
    </ul>
  );
}

/** The missing rows of each student, in the order the server lists them. */
function byStudent(missing) {
  const groups = new Map();
  for (const row of missing) groups.set(row.student, [...(groups.get(row.student) || []), row]);
  return [...groups.values()];
}
