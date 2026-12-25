'use client';

import { useState } from 'react';
import { askConfirm } from '@pravyo/ui/dialogs';
import { useRememberedState } from '@pravyo/ui/rememberedState';
import useIsPhone from '@pravyo/ui/useIsPhone';
import { ChevronDown as FaChevronDown, Plus as FaPlus } from 'lucide-react';
import { useCas } from '../layout/CasLayout.js';
import { useCasMutation, useCasQuery } from '../../lib/client/useCas.js';
import { Alert, Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, Spinner } from '../ui/Kit.js';
import IssueDateInput from '../ui/IssueDateInput.js';
import CasExamRow from './CasExamRow.js';
import { todayBsNumeric } from '@pravyo/core/nepaliDate';

/** Name, title on the card and issue date; `years` lets an exam move to another year. */
function ExamForm({ value, onChange, years, onSubmit, onCancel, pending, calendar, t }) {
  const set = (field) => (event) => onChange({ ...value, [field]: event.target.value });
  return (
    <form onSubmit={onSubmit}>
      <div className="grid gap-x-3 sm:grid-cols-2">
        <Field label={t('Exam name', 'परीक्षाको नाम')} required>
          <Input autoFocus required minLength={2} maxLength={120} value={value.name} placeholder="First Terminal Exam 2083" onChange={set('name')} />
        </Field>
        <Field label={t('Title on the report card', 'नतिजा पत्रको शीर्षक')}>
          <Input maxLength={120} value={value.reportTitle} placeholder={value.name || 'First Terminal Exam'} onChange={set('reportTitle')} />
        </Field>
        <Field label={t('Issue date (B.S.)', 'जारी मिति (वि.सं.)')} required>
          <IssueDateInput required value={value.issueDate} onChange={(issueDate) => onChange({ ...value, issueDate })} calendar={calendar} t={t} />
        </Field>
        {years && (
          <Field label={t('Academic year', 'शैक्षिक वर्ष')}>
            <Select value={value.academicYear} onChange={set('academicYear')}>{years.map((year) => <option key={year.id} value={year.id}>{year.label}</option>)}</Select>
          </Field>
        )}
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending} className="max-sm:flex-1">{t('Save', 'सुरक्षित गर्नुहोस्')}</Button>
        <Button variant="secondary" onClick={onCancel}>{t('Cancel', 'रद्द गर्नुहोस्')}</Button>
      </div>
    </form>
  );
}

export default function ManageExamsPage() {
  const { actor, academicYear, years, school, t } = useCas();
  const isPhone = useIsPhone();
  // Filters are remembered until the page is refreshed.
  const [yearId, setYearId] = useRememberedState('cas-exams:year', '');
  const [gradeChoice, setGradeChoice] = useRememberedState('cas-exams:grade', '');
  const [creating, setCreating] = useState(null);
  const [editing, setEditing] = useState(null);
  const [openExamId, setOpenExamId] = useState('');
  const canEdit = actor?.role === 'SCHOOL_ADMIN';
  const selectedYearId = (years.some((year) => year.id === yearId) && yearId) || academicYear?.id || '';
  const grades = school?.grades || [];
  const selectedGrade = grades.includes(gradeChoice) ? gradeChoice : grades[0] || '';
  const curriculumQuery = useCasQuery(
    selectedGrade && selectedYearId
      ? `/api/cas/curriculum?${new URLSearchParams({ grade: selectedGrade, academicYear: selectedYearId })}`
      : null,
  );
  const subjects = curriculumQuery.data || [];
  const subjectName = (subject) => t(subject.titleEn, subject.titleNe) || subject.code;
  const themeName = (theme) => t(theme.titleEn, theme.titleNe) || theme.titleEn || theme.titleNe || theme.key;
  const queryPath = selectedYearId
    ? `/api/cas/exams?${new URLSearchParams({ academicYear: selectedYearId, includeArchived: 'true' })}`
    : null;
  const examsQuery = useCasQuery(queryPath);
  const { run, pending, error, success, setSuccess } = useCasMutation();
  const exams = examsQuery.data?.exams || [];
  const assignments = examsQuery.data?.assignments || [];
  const teacherAssignmentQuery = useCasQuery(
    selectedYearId && selectedGrade
      ? `/api/cas/exam-teachers?${new URLSearchParams({ academicYear: selectedYearId, grade: selectedGrade })}`
      : null,
  );
  const teacherAssignments = teacherAssignmentQuery.data?.assignments || [];
  const teachers = teacherAssignmentQuery.data?.teachers || [];
  // How far each exam is published for the selected grade (school only).
  const publishingQuery = useCasQuery(
    canEdit && selectedYearId && selectedGrade
      ? `/api/cas/results/exam-publishing?${new URLSearchParams({ academicYear: selectedYearId, grade: selectedGrade })}`
      : null,
  );
  const gradeStudents = publishingQuery.data?.students || 0;
  const publishedCount = (exam) => publishingQuery.data?.exams?.find((row) => row.exam === exam.id)?.published || 0;
  const startCreate = () => {
    setEditing(null);
    setCreating({ name: '', reportTitle: '', issueDate: todayBsNumeric() });
  };

  async function createExam(event) {
    event.preventDefault();
    const result = await run('/api/cas/exams', {
      method: 'POST', body: { academicYear: selectedYearId, name: creating.name, reportTitle: creating.reportTitle, issueDate: creating.issueDate },
    }, { successMessage: t('Exam created', 'परीक्षा सिर्जना भयो') });
    if (result.ok) {
      setCreating(null);
      examsQuery.reload();
    }
  }

  async function saveExam(event) {
    event.preventDefault();
    const result = await run('/api/cas/exams', {
      method: 'PATCH', body: {
        exam: editing.id,
        name: editing.name,
        academicYear: editing.academicYear,
        reportTitle: editing.reportTitle,
        issueDate: editing.issueDate,
      },
    }, { successMessage: t('Exam updated', 'परीक्षा अद्यावधिक भयो') });
    if (result.ok) {
      setEditing(null);
      examsQuery.reload();
    }
  }

  async function deleteExam(exam) {
    if (!(await askConfirm({
      title: t(`Delete “${exam.name}”?`, `“${exam.name}” हटाउने?`),
      message: t(
        'If it already has marks or results it is archived instead, and every published result stays in Student Result.',
        'अङ्क वा नतिजा भएको परीक्षा हट्दैन, सङ्ग्रहमा राखिन्छ, र प्रकाशित नतिजा Student Result मा रहिरहन्छ।',
      ),
      confirmLabel: t('Delete exam', 'परीक्षा हटाउनुहोस्'),
      cancelLabel: t('Cancel', 'रद्द गर्नुहोस्'),
    }))) return;
    const result = await run('/api/cas/exams', {
      method: 'DELETE', body: { exam: exam.id },
    });
    if (result.ok) {
      setSuccess(result.data?.archived
        ? t('Exam archived. Its published results are kept in Student Result.', 'परीक्षा संग्रहित भयो। प्रकाशित नतिजा Student Result मा सुरक्षित छ।')
        : t('Exam deleted', 'परीक्षा हटाइयो'));
      if (openExamId === exam.id) setOpenExamId('');
      if (editing?.id === exam.id) setEditing(null);
      examsQuery.reload();
    }
  }

  /** Mark (or clear) the live / upcoming exam every exam picker opens on. */
  async function setCurrent(exam, current) {
    const result = await run('/api/cas/exams', {
      method: 'PATCH', body: { action: 'set-current', exam: exam.id, current },
    }, {
      successMessage: current
        ? t(`${exam.name} is now the current exam. Teachers and every exam list open on it.`, `${exam.name} अब चालु परीक्षा हो।`)
        : t('Current exam cleared.', 'चालु परीक्षा हटाइयो।'),
    });
    if (result.ok) examsQuery.reload();
  }

  async function restoreExam(exam) {
    const result = await run('/api/cas/exams', {
      method: 'PATCH', body: { action: 'restore', exam: exam.id },
    }, { successMessage: t('Exam restored', 'परीक्षा पुनः सक्रिय भयो') });
    if (result.ok) examsQuery.reload();
  }

  async function toggleExamTheme(exam, subject, theme, assigned) {
    if (!selectedGrade) return;
    const assignedExamIds = assignments
      .filter((assignment) =>
        assignment.grade === selectedGrade &&
        assignment.subject === subject.id &&
        assignment.themeKey === theme.key)
      .map((assignment) => assignment.exam);
    const nextExamIds = assigned
      ? assignedExamIds.filter((id) => id !== exam.id)
      : [...new Set([...assignedExamIds, exam.id])];
    const result = await run('/api/cas/exams', {
      method: 'PUT',
      body: {
        academicYear: selectedYearId,
        grade: selectedGrade,
        subject: subject.id,
        themeKey: theme.key,
        examIds: nextExamIds,
      },
    }, {
      successMessage: assigned
        ? t('Theme removed from exam', 'परीक्षाबाट थिम हटाइयो')
        : t('Theme added to exam', 'थिम परीक्षामा थपियो'),
    });
    if (result.ok) examsQuery.reload();
  }

  async function toggleSubjectTeacher(exam, subject, teacher, assigned) {
    const teacherIds = teacherAssignments
      .filter((row) => row.exam === exam.id && row.grade === selectedGrade && row.subject === subject.id)
      .map((row) => row.teacher);
    const nextTeacherIds = assigned
      ? teacherIds.filter((id) => id !== teacher.id)
      : [...new Set([...teacherIds, teacher.id])];
    const result = await run('/api/cas/exam-teachers', {
      method: 'POST',
      body: {
        academicYear: selectedYearId,
        exam: exam.id,
        grade: selectedGrade,
        subject: subject.id,
        teacherIds: nextTeacherIds,
      },
    }, {
      successMessage: assigned
        ? t('Teacher access removed', 'Teacher access removed')
        : t('Teacher assigned to this subject', 'Teacher assigned to this subject'),
    });
    if (result.ok) teacherAssignmentQuery.reload();
  }

  return (
    <>
      <PageHeader
        title={t('Manage Exams', 'परीक्षा व्यवस्थापन')}
        actions={canEdit && !creating && <Button disabled={!selectedYearId} onClick={startCreate}><FaPlus aria-hidden />{t('Create exam', 'परीक्षा सिर्जना गर्नुहोस्')}</Button>}
      />

      {(error || examsQuery.error) && <Alert tone="danger">{error || examsQuery.error}</Alert>}
      {success && <Alert tone="success">{success}</Alert>}
      {!selectedYearId && (
        <Alert tone="info">{t('Configure an academic year in Pravyo before managing exams.', 'परीक्षा व्यवस्थापन गर्नुअघि Pravyo मा शैक्षिक वर्ष सेट गर्नुहोस्।')}</Alert>
      )}

      <Card>
        <div className="grid grid-cols-2 gap-3 max-sm:-mb-3">
          <Field label={t('Academic year', 'शैक्षिक वर्ष')}>
            <Select value={selectedYearId} onChange={(event) => setYearId(event.target.value)}>
              {(years.length ? years : academicYear ? [academicYear] : []).map((year) => (
                <option key={year.id} value={year.id}>{year.label}</option>
              ))}
            </Select>
          </Field>
          <Field label={t('Grade', 'कक्षा')}>
            <Select value={selectedGrade} onChange={(event) => setGradeChoice(event.target.value)} disabled={!grades.length}>
              {grades.map((grade) => <option key={grade} value={grade}>{grade}</option>)}
            </Select>
          </Field>
        </div>
      </Card>

      {creating && (
        <Card title={t('New exam', 'नयाँ परीक्षा')}>
          <ExamForm value={creating} onChange={setCreating} onSubmit={createExam} onCancel={() => setCreating(null)} pending={pending || !selectedYearId} calendar={actor?.calendar} t={t} />
        </Card>
      )}

      <Card>
        {canEdit && !examsQuery.loading && exams.some((exam) => exam.status === 'ACTIVE') && !exams.some((exam) => exam.isCurrent) && (
          <p className="mb-3 rounded-control bg-surface-2 px-3 py-2 text-sm text-muted">
            {t('No current exam yet. Choose it with ⋮ beside the exam, so teachers and results open on it.', 'चालु परीक्षा छैन। परीक्षाको ⋮ बाट छान्नुहोस्, अनि शिक्षक र नतिजा सोही परीक्षामा खुल्छन्।')}
          </p>
        )}
        {examsQuery.loading ? <Spinner label={t('Loading exams…', 'परीक्षा लोड हुँदैछ…')} /> : exams.length ? (
          <div className="divide-line">
            {exams.map((exam) => {
              // Theme keys this exam covers in the selected grade, per subject.
              const assignedBySubject = new Map();
              for (const assignment of assignments) {
                if (assignment.exam !== exam.id || assignment.grade !== selectedGrade) continue;
                if (!assignedBySubject.has(assignment.subject)) assignedBySubject.set(assignment.subject, new Set());
                assignedBySubject.get(assignment.subject).add(assignment.themeKey);
              }
              const themeCount = curriculumQuery.loading ? null : subjects.reduce(
                (sum, subject) => sum + (subject.themes || []).filter((theme) => assignedBySubject.get(subject.id)?.has(theme.key)).length, 0);
              const isEditing = editing?.id === exam.id;
              const isThemePanelOpen = openExamId === exam.id;
              const published = publishedCount(exam);
              return (
                <div key={exam.id} className="py-3">
                  {isEditing ? (
                    <ExamForm value={editing} onChange={setEditing} years={years} onSubmit={saveExam} onCancel={() => setEditing(null)} pending={pending} calendar={actor?.calendar} t={t} />
                  ) : (
                    <CasExamRow
                      exam={exam}
                      grade={selectedGrade}
                      calendar={actor?.calendar}
                      themeCount={themeCount}
                      published={published}
                      students={gradeStudents}
                      canEdit={canEdit}
                      pending={pending}
                      open={isThemePanelOpen}
                      onToggle={() => setOpenExamId(isThemePanelOpen ? '' : exam.id)}
                      onCurrent={(current) => setCurrent(exam, current)}
                      onEdit={() => { setCreating(null); setEditing({ id: exam.id, name: exam.name, reportTitle: exam.reportTitle || exam.name, issueDate: exam.issueDate || '', academicYear: exam.academicYear }); }}
                      onDelete={() => deleteExam(exam)}
                      onRestore={() => restoreExam(exam)}
                      t={t}
                    />
                  )}
                  {isThemePanelOpen && !isEditing && (
                    <section id={`exam-themes-${exam.id}`} className="mt-4 border-t border-line pt-4" aria-label={`${exam.name} themes`}>
                      {!selectedGrade ? <p className="text-sm text-muted">{t('No grades are configured for this school.', 'No grades are configured for this school.')}</p>
                        : curriculumQuery.loading ? <Spinner label={t('Loading themes...', 'Loading themes...')} />
                          : curriculumQuery.error ? <Alert tone="danger">{curriculumQuery.error}</Alert>
                            : subjects.length ? (
                                <>
                                  <div className="grid gap-3 sm:grid-cols-[repeat(auto-fill,minmax(16rem,1fr))]">
                                    {subjects.map((subject) => {
                                      const themes = subject.themes || [];
                                      const assignedKeys = assignedBySubject.get(subject.id) || new Set();
                                       const subjectTeacherIds = teacherAssignments
                                         .filter((row) => row.exam === exam.id && row.grade === selectedGrade && row.subject === subject.id)
                                         .map((row) => row.teacher);
                                       const assignedTeachers = teachers.filter((teacher) => subjectTeacherIds.includes(teacher.id));
                                      return (
                                        <details key={subject.id} open={!isPhone} className="card group min-w-0 self-start overflow-hidden">
                                          <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-2 bg-surface-2 px-3 py-2 group-open:border-b group-open:border-line">
                                            <span className="min-w-0 flex-1">
                                              <span className="block break-words text-sm font-semibold text-ink">{subjectName(subject)}</span>
                                              <span className="block truncate text-xs text-muted">{assignedTeachers.map((teacher) => teacher.name).join(', ') || t('No teacher yet', 'शिक्षक छैन')}</span>
                                            </span>
                                            <Badge tone={assignedKeys.size ? 'success' : 'neutral'}>{t(`${assignedKeys.size} of ${themes.length} themes`, `${assignedKeys.size}/${themes.length} थिम`)}</Badge>
                                            <FaChevronDown aria-hidden size={18} className="shrink-0 text-muted transition-transform group-open:rotate-180" />
                                          </summary>
                                           <div className="border-b border-line px-3 py-3">
                                             <p className="text-xs font-semibold text-muted">
                                               {t('Teachers who can give marks', 'अङ्क दिन सक्ने शिक्षक')}
                                             </p>
                                             {canEdit ? (
                                               teacherAssignmentQuery.loading ? <p className="mt-2 text-xs text-muted">{t('Loading teachers...', 'Loading teachers...')}</p>
                                                 : teachers.length ? (
                                                   <div className="mt-2 space-y-1.5">
                                                     {teachers.map((teacher) => {
                                                       const assigned = subjectTeacherIds.includes(teacher.id);
                                                       const locked = pending || exam.status === 'ARCHIVED';
                                                       return (
                                                         <label key={teacher.id} className={`flex min-h-10 items-center gap-2.5 text-sm ${locked ? 'cursor-not-allowed opacity-70' : 'cursor-pointer'}`}>
                                                           <input
                                                             type="checkbox"
                                                             checked={assigned}
                                                             disabled={locked}
                                                             onChange={() => toggleSubjectTeacher(exam, subject, teacher, assigned)}
                                                             className="h-4 w-4 accent-[var(--brand-primary)]"
                                                           />
                                                           <span className="min-w-0 break-words text-ink">{teacher.name}</span>
                                                           {teacher.subject && <span className="text-xs text-muted">{teacher.subject}</span>}
                                                         </label>
                                                       );
                                                     })}
                                                   </div>
                                                 ) : <p className="mt-2 text-xs text-muted">{t('Register an active teacher in Praavyo first.', 'Register an active teacher in Praavyo first.')}</p>
                                             ) : (
                                               <p className="mt-2 text-xs text-muted">
                                                 {assignedTeachers.length
                                                   ? assignedTeachers.map((teacher) => teacher.name).join(', ')
                                                   : t('No teachers assigned', 'No teachers assigned')}
                                               </p>
                                             )}
                                           </div>
                                          {themes.length ? (
                                            <div className="divide-line">
                                              {themes.map((theme) => {
                                                const assigned = assignedKeys.has(theme.key);
                                                const name = themeName(theme);
                                                const locked = !canEdit || pending || exam.status === 'ARCHIVED' || !theme.outcomeCount || published > 0;
                                                return (
                                                  <label key={theme.key} className={`flex items-start gap-3 px-3 py-2.5 ${locked ? 'cursor-not-allowed opacity-70' : 'cursor-pointer hover:bg-surface-2'}`}>
                                                    <input
                                                      type="checkbox"
                                                      className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--brand-primary)]"
                                                      checked={assigned}
                                                      disabled={locked}
                                                      onChange={() => toggleExamTheme(exam, subject, theme, assigned)}
                                                      aria-label={`${assigned ? 'Remove' : 'Add'} ${name} from ${exam.name}`}
                                                    />
                                                    <span className="min-w-0">
                                                      <span className="block break-words text-sm font-medium text-ink">{theme.sequence ? `Theme ${theme.sequence}: ` : ''}{name}</span>
                                                      {!theme.outcomeCount && <span className="block text-xs text-muted">{t('No outcomes', 'No outcomes')}</span>}
                                                    </span>
                                                  </label>
                                                );
                                              })}
                                            </div>
                                          ) : (
                                            <p className="px-3 py-2.5 text-xs text-muted">{t('Add themes to this subject in Curriculum first.', 'Add themes to this subject in Curriculum first.')}</p>
                                          )}
                                        </details>
                                      );
                                    })}
                                  </div>
                                  {published > 0 && exam.status !== 'ARCHIVED' && <p className="mt-2 text-xs text-muted">{t(`Results for ${selectedGrade} are published, so this exam's themes are locked. Unpublish to change them.`, `${selectedGrade} को नतिजा प्रकाशित भएकाले थिम लक छन्। परिवर्तन गर्न अप्रकाशित गर्नुहोस्।`)}</p>}
                                  {exam.status === 'ARCHIVED' && <p className="mt-2 text-xs text-muted">{t('This exam is archived, so its themes are locked and its published results stay unchanged. Restore it to make changes.', 'यो परीक्षा संग्रहित छ, त्यसैले थिम परिवर्तन हुँदैन र प्रकाशित नतिजा जस्ताको तस्तै रहन्छ। परिवर्तन गर्न पुनः सक्रिय गर्नुहोस्।')}</p>}
                                  {!canEdit && <p className="mt-2 text-xs text-muted">{t('Only a school administrator can change exam themes.', 'Only a school administrator can change exam themes.')}</p>}
                                </>
                              ) : <EmptyState title={t('No subjects available', 'No subjects available')} description={t('Add subjects for this grade in Curriculum first.', 'Add subjects for this grade in Curriculum first.')} />}
                    </section>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            title={t('No exams yet', 'अहिलेसम्म परीक्षा छैन')}
            description={t('Create an exam for this year, then add its themes.', 'यस वर्षको परीक्षा सिर्जना गरी थिम थप्नुहोस्।')}
          />
        )}
      </Card>
    </>
  );
}
