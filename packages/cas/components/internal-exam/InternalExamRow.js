'use client';

import { Pencil, PenLine, Trash2, Users } from 'lucide-react';
import { issueDateWords } from '../ui/IssueDateInput.js';
import ExamRow, { PublishedBadge } from '../exams/ExamRow.js';

/**
 * An internal exam in Manage Exams. `onUseCurrent` moves an exam that still
 * has an earlier full-marks structure to the school's current one; `onMarks`
 * remembers the exam, so Mark Entry opens on it.
 */
export default function InternalExamRow({ exam, calendar, pending, open, onToggle, onMarks, onEdit, onDelete, onUseCurrent, t }) {
  const issued = issueDateWords(exam.issueDate, calendar, t('en', 'ne'));
  const older = exam.published ? ''
    : exam.pinned ? t('Still on the structure it was published with.', 'प्रकाशन हुँदाकै संरचनामा छ।')
      : exam.oldSplit ? t('Marks were entered on the earlier full marks.', 'अङ्क पहिलेकै पूर्णाङ्कमा भरिएको छ।') : '';
  return (
    <ExamRow
      name={exam.name}
      facts={issued && t(`Issue date ${issued}`, `जारी मिति ${issued}`)}
      warning={older && (
        <>
          {older}{' '}
          <button type="button" className="font-semibold underline" disabled={pending} onClick={onUseCurrent}>{t('Use the current one', 'हालको प्रयोग गर्नुहोस्')}</button>
        </>
      )}
      badges={exam.published && <PublishedBadge t={t} />}
      publishHref={`/school/internal-exam/exams/publish?exam=${exam.id}`}
      toggle={{ label: t('Teachers', 'शिक्षक'), icon: Users, open, onToggle, controls: `exam-teachers-${exam.id}` }}
      options={[
        { label: exam.published ? t('View marks', 'अङ्क हेर्नुहोस्') : t('Enter marks', 'अङ्क प्रविष्टि'), icon: PenLine, href: '/school/internal-exam/marks', onSelect: onMarks },
        !exam.published && { label: t('Edit', 'सम्पादन'), icon: Pencil, onSelect: onEdit, disabled: pending },
        !exam.published && { label: t('Delete', 'मेटाउनुहोस्'), icon: Trash2, danger: true, onSelect: onDelete, disabled: pending },
      ]}
      t={t}
    />
  );
}
