'use client';

import { BookOpen, Pencil, Star, StarOff, Trash2, Undo2 } from 'lucide-react';
import { Badge } from '../ui/Kit.js';
import { issueDateWords } from '../ui/IssueDateInput.js';
import ExamRow, { PublishedBadge } from './ExamRow.js';

/**
 * A CAS exam in Manage Exams. `themeCount` is null while themes load.
 * `published`: how many students of this grade have their result, out of
 * `students`.
 */
export default function CasExamRow({ exam, grade, calendar, themeCount, published, students, canEdit, pending, open, onToggle, onCurrent, onEdit, onDelete, onRestore, t }) {
  const archived = exam.status === 'ARCHIVED';
  const issued = issueDateWords(exam.issueDate, calendar, t('en', 'ne'));
  const facts = [
    themeCount == null ? '' : themeCount
      ? t(`${themeCount} theme${themeCount === 1 ? '' : 's'} in ${grade}`, `${grade} मा ${themeCount} थिम`)
      : t(`No themes in ${grade} yet`, `${grade} मा थिम छैन`),
    issued && t(`Issue date ${issued}`, `जारी मिति ${issued}`),
  ].filter(Boolean).join('\u00a0· ');
  return (
    <ExamRow
      name={exam.name}
      facts={facts}
      warning={canEdit && !archived && !exam.issueDate
        ? t('No issue date yet. Add it with Edit before you publish.', 'जारी मिति छैन। प्रकाशनअघि सम्पादनबाट राख्नुहोस्।')
        : null}
      badges={(
        <>
          {exam.isCurrent && <Badge tone="success"><Star aria-hidden size={12} /> {t('Current exam', 'चालु परीक्षा')}</Badge>}
          {archived && <Badge tone="warning">{t('Archived', 'संग्रहित')}</Badge>}
          {published > 0 && <PublishedBadge waiting={students - published} t={t} />}
        </>
      )}
      publishHref={canEdit && !archived ? `/school/cas/exams/publish?exam=${exam.id}` : ''}
      toggle={{ label: t('Themes and teachers', 'थिम र शिक्षक'), icon: BookOpen, open, onToggle, controls: `exam-themes-${exam.id}` }}
      options={canEdit && [
        !archived && (exam.isCurrent
          ? { label: t('Clear current exam', 'चालु परीक्षा हटाउनुहोस्'), icon: StarOff, onSelect: () => onCurrent(false), disabled: pending }
          : { label: t('Set as current exam', 'चालु परीक्षा बनाउनुहोस्'), icon: Star, onSelect: () => onCurrent(true), disabled: pending }),
        { label: t('Edit', 'सम्पादन'), icon: Pencil, onSelect: onEdit, disabled: pending },
        archived
          ? { label: t('Restore', 'पुनः सक्रिय'), icon: Undo2, onSelect: onRestore, disabled: pending }
          : { label: t('Delete', 'हटाउनुहोस्'), icon: Trash2, danger: true, onSelect: onDelete, disabled: pending },
      ]}
      t={t}
    />
  );
}
