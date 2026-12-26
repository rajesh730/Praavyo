'use client';

import { useState } from 'react';
import { todayBsNumeric } from '@pravyo/core/nepaliDate';
import { Button, Card, Field, Select } from '../ui/Kit.js';
import IssueDateInput, { issueDateWords } from '../ui/IssueDateInput.js';

/**
 * Which exam the Publish results page shows, and the issue date its cards
 * print. `needsDate`: nothing can be published until there is one (CAS).
 * `onIssueDate(value)` resolves to whether it was saved.
 */
export default function PublishExamBar({ t, exam, exams, examId, calendar, needsDate, anyPublished, pending, onExam, onIssueDate }) {
  const [typed, setTyped] = useState(null); // null = not changing it
  const date = issueDateWords(exam?.issueDate, calendar, t('en', 'ne'));

  async function save(event) {
    event.preventDefault();
    if (await onIssueDate(typed ?? todayBsNumeric())) setTyped(null);
  }

  return (
    <Card>
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        {exams.length > 1 ? (
          <Select aria-label={t('Exam', 'परीक्षा')} className="sm:max-w-sm" value={examId || exam?.id || ''} disabled={pending} onChange={(event) => { setTyped(null); onExam(event.target.value); }}>
            {exams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
        ) : <h2 className="text-base">{exam?.name}</h2>}

        {exam && (needsDate || typed !== null ? (
          <form onSubmit={save} className="flex flex-wrap items-start gap-2">
            <Field label={t('Issue date (B.S.)', 'जारी मिति (वि.सं.)')} className="mb-0 w-44">
              <IssueDateInput required value={typed ?? todayBsNumeric()} onChange={setTyped} calendar={calendar} t={t} />
            </Field>
            <Button type="submit" className="mt-7" disabled={pending}>{t('Save', 'सुरक्षित गर्नुहोस्')}</Button>
            {!needsDate && <Button variant="ghost" className="mt-7" onClick={() => setTyped(null)}>{t('Cancel', 'रद्द गर्नुहोस्')}</Button>}
          </form>
        ) : (
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
            {date && <span>{t('Issue date:', 'जारी मिति:')} <span className="font-semibold text-ink">{date}</span></span>}
            <button type="button" className={date ? 'btn btn-ghost btn-sm' : 'btn btn-soft btn-sm'} disabled={pending} onClick={() => setTyped(exam.issueDate || todayBsNumeric())}>
              {date ? t('Change', 'बदल्नुहोस्') : t('Add issue date', 'जारी मिति राख्नुहोस्')}
            </button>
          </p>
        ))}
      </div>
      {needsDate && <p className="mt-2 text-sm text-warning">{t('Set the issue date before publishing.', 'प्रकाशन अघि जारी मिति राख्नुहोस्।')}</p>}
      {!needsDate && typed !== null && anyPublished && (
        <p className="mt-2 text-sm text-muted">{t('The cards already published will print the new date too.', 'प्रकाशित भइसकेका नतिजा पत्रमा पनि नयाँ मिति छापिन्छ।')}</p>
      )}
    </Card>
  );
}
