'use client';

import { useEffect, useState } from 'react';
import { useRememberedState } from '@pravyo/ui/rememberedState';
import useIsPhone from '@pravyo/ui/useIsPhone';
import Link from 'next/link';
import { ArrowLeft as FaArrowLeft, BookOpen as FaBookOpen, Check as FaCheck, ChevronDown as FaChevronDown, ChevronUp as FaChevronUp, Lock as FaLock, Pen as FaPen, Plus as FaPlus, Send as FaPaperPlane, Star as FaStar, Trash2 as FaTrash, X as FaTimes, Undo2 as FaUndo, Unlock as FaUnlock } from 'lucide-react';
import { useCas } from '../layout/CasLayout.js';
import { casFetch, useCasMutation, useCasQuery } from '../../lib/client/useCas.js';
import { Alert, Badge, Button, Card, EmptyState, Field, Input, PageHeader, Select, Spinner } from '../ui/Kit.js';
import IssueDateInput from '../ui/IssueDateInput.js';
import PublishCheckDialog, { missingWorkLabel } from '../result/PublishCheckDialog.js';
import { todayBsNumeric } from '@pravyo/core/nepaliDate';

export default function ManageExamsPage() {
  const { actor, academicYear, years, school, t } = useCas();
  const isPhone = useIsPhone();
  // Filters are remembered until the page is refreshed.
  const [yearId, setYearId] = useRememberedState('cas-exams:year', '');
  const [gradeChoice, setGradeChoice] = useRememberedState('cas-exams:grade', '');
  const [examName, setExamName] = useState('');
  const [reportTitle, setReportTitle] = useState('');
  const [issueDate, setIssueDate] = useState(() => todayBsNumeric());
  const [missingRule, setMissingRule] = useState('ABSENT');
  const [editing, setEditing] = useState(null);
  const [openExamId, setOpenExamId] = useState('');
  const [showCreate, setShowCreate] = useState(false);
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
  // { exam, action: 'publish' | 'unpublish' } while a confirmation is open.
  const [publishing, setPublishing] = useState(null);

  async function changePublishing(publishAnyway = false) {
    const { exam, action } = publishing;
    setPublishing(null);
    const result = await run('/api/cas/results/exam-publishing', {
      method: 'POST',
      body: {
        academicYear: selectedYearId, grade: selectedGrade, exam: exam.id, action,
        ...(action === 'publish' ? { publishAnyway: Boolean(publishAnyway) } : {}),
      },
    });
    if (result.ok) {
      const data = result.data || {};
      if (action === 'unpublish') {
        setSuccess(t(
          `${exam.name} unpublished for ${selectedGrade}. ${data.unpublished || 0} report card${data.unpublished === 1 ? ' was' : 's were'} removed and the marks are unlocked for editing.`,
          `${selectedGrade} को ${exam.name} अप्रकाशित भयो। अङ्क सम्पादनका लागि खुला छन्।`,
        ));
      } else {
        const failed = data.failed?.length || 0;
        const completed = data.completedMissing || 0;
        setSuccess(t(
          `${exam.name} published for ${selectedGrade}: ${data.published || 0} report card${data.published === 1 ? '' : 's'} sent to students and parents. The marks are now locked.${completed ? ` ${completed} missing subject mark${completed === 1 ? ' was' : 's were'} completed by this exam's missing-marks rule.` : ''}${failed ? ` ${failed} could not be published; open Student Result to see why.` : ''}`,
          `${selectedGrade} को ${exam.name} प्रकाशित भयो। अङ्क अब लक छन्।`,
        ));
      }
      publishingQuery.reload();
    }
  }

  async function createExam(event) {
    event.preventDefault();
    const result = await run('/api/cas/exams', {
      method: 'POST', body: { academicYear: selectedYearId, name: examName, reportTitle, issueDate, ...missingRuleBody(missingRule) },
    }, { successMessage: t('Exam created', 'परीक्षा सिर्जना भयो') });
    if (result.ok) {
      setExamName('');
      setReportTitle('');
      setIssueDate(todayBsNumeric());
      setMissingRule('ABSENT');
      setShowCreate(false);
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
        ...missingRuleBody(editing.missingRule),
      },
    }, { successMessage: t('Exam updated', 'परीक्षा अद्यावधिक भयो') });
    if (result.ok) {
      setEditing(null);
      examsQuery.reload();
    }
  }

  async function deleteExam(exam) {
    if (!window.confirm(t(
      `Delete "${exam.name}"?\n\nIf no marks or results exist yet, it is removed completely. ` +
      'If it already has marks or results, it is archived instead: it leaves assessment, ' +
      'but every published result stays in Student Result.',
      `"${exam.name}" हटाउने?\n\nअङ्क वा नतिजा नभएको परीक्षा पूर्ण रूपमा हट्छ। ` +
      'अङ्क वा नतिजा भएको परीक्षा संग्रहित हुन्छ, र प्रकाशित नतिजा Student Result मा रहिरहन्छ।',
    ))) return;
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
        description={t('Create an exam once a year. Then choose its themes and teachers for each grade.', 'हरेक शैक्षिक वर्षमा परीक्षा एकपटक सिर्जना गर्नुहोस्। यो सबै कक्षामा उपलब्ध हुन्छ; थिमको तोकाइ कक्षाअनुसार रहन्छ।')}
        actions={<Link href="/school/cas/curriculum" className="btn btn-secondary max-sm:hidden"><FaArrowLeft aria-hidden />{t('Curriculum', 'पाठ्यक्रम')}</Link>}
      />

      {publishing?.action === 'publish' && (
        <ExamPublishDialog
          t={t}
          exam={publishing.exam}
          grade={selectedGrade}
          academicYear={selectedYearId}
          onCancel={() => setPublishing(null)}
          onConfirm={changePublishing}
        />
      )}
      {publishing?.action === 'unpublish' && (
        <ExamUnpublishDialog
          t={t}
          exam={publishing.exam}
          grade={selectedGrade}
          published={publishedCount(publishing.exam)}
          onCancel={() => setPublishing(null)}
          onConfirm={changePublishing}
        />
      )}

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

      <Card
        title={t('Exams', 'परीक्षाहरू')}
        description={t('Exams are shared across all grades in this academic year.', 'यस शैक्षिक वर्षका परीक्षा सबै कक्षामा साझा हुन्छन्।')}
        actions={canEdit && <Button onClick={() => { setShowCreate((value) => !value); setEditing(null); }}><FaPlus aria-hidden />{showCreate ? t('Cancel', 'रद्द गर्नुहोस्') : t('Create exam', 'परीक्षा सिर्जना गर्नुहोस्')}</Button>}
      >
        {showCreate && (
          <form onSubmit={createExam} className="mb-4 grid gap-3 border-b border-line pb-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_10rem_minmax(0,1fr)_auto] xl:items-end">
            <Field label={t('Exam name', 'परीक्षाको नाम')} required>
              <Input autoFocus required minLength={2} maxLength={120} value={examName} placeholder="First Terminal Examination 2083" onChange={(event) => setExamName(event.target.value)} />
            </Field>
            <Field label={t('Report title', 'नतिजा शीर्षक')}>
              <Input maxLength={120} value={reportTitle} placeholder={examName || 'First Terminal Exam'} onChange={(event) => setReportTitle(event.target.value)} />
            </Field>
            <Field label={t('Issue date (B.S.)', 'जारी मिति (वि.सं.)')} required>
              <IssueDateInput required value={issueDate} onChange={setIssueDate} calendar={actor?.calendar} t={t} />
            </Field>
            <Field label={t('If marks are missing at publishing', 'प्रकाशन गर्दा अङ्क छुटेमा')}>
              <MissingRuleSelect t={t} value={missingRule} onChange={setMissingRule} />
            </Field>
            <Button type="submit" disabled={pending || !selectedYearId}>{t('Save exam', 'परीक्षा सुरक्षित गर्नुहोस्')}</Button>
          </form>
        )}

        {canEdit && !examsQuery.loading && exams.some((exam) => exam.status === 'ACTIVE') && !exams.some((exam) => exam.isCurrent) && (
          <p className="mb-3 flex items-start gap-2 rounded-control bg-surface-2 px-3 py-2 text-sm text-muted">
            <FaStar aria-hidden size={14} className="mt-0.5 shrink-0 text-brand" />
            {t('Mark the exam that is running now or coming next as the current exam. Teachers, assessment and Student Result then open on it automatically.', 'अहिले चलिरहेको वा आउने परीक्षालाई चालु परीक्षा बनाउनुहोस्। शिक्षक, मूल्याङ्कन र नतिजा सोही परीक्षामा खुल्छन्।')}
          </p>
        )}
        {examsQuery.loading ? <Spinner label={t('Loading exams…', 'परीक्षा लोड हुँदैछ…')} /> : exams.length ? (
          <div className="divide-line">
            {exams.map((exam) => {
              const assignedGrades = [...new Set(assignments.filter((assignment) => assignment.exam === exam.id).map((assignment) => assignment.grade))];
              // Theme keys this exam covers in the selected grade, per subject.
              const assignedBySubject = new Map();
              for (const assignment of assignments) {
                if (assignment.exam !== exam.id || assignment.grade !== selectedGrade) continue;
                if (!assignedBySubject.has(assignment.subject)) assignedBySubject.set(assignment.subject, new Set());
                assignedBySubject.get(assignment.subject).add(assignment.themeKey);
              }
              const assignedSubjects = subjects
                .map((subject) => ({
                  subject,
                  themes: (subject.themes || []).filter((theme) => assignedBySubject.get(subject.id)?.has(theme.key)),
                }))
                .filter((entry) => entry.themes.length);
              const isEditing = editing?.id === exam.id;
              const isThemePanelOpen = openExamId === exam.id;
              const published = publishedCount(exam);
              const fullyPublished = published > 0 && published >= gradeStudents;
              return (
                <div key={exam.id} className="py-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  {isEditing ? (
                    <form onSubmit={saveExam} className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_10rem_10rem_minmax(0,1fr)_auto] xl:items-end">
                      <Field label={t('Exam name', 'परीक्षाको नाम')}><Input autoFocus required minLength={2} maxLength={120} value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} /></Field>
                      <Field label={t('Report title', 'नतिजा शीर्षक')}><Input maxLength={120} value={editing.reportTitle} onChange={(event) => setEditing({ ...editing, reportTitle: event.target.value })} /></Field>
                      <Field label={t('Issue date (B.S.)', 'जारी मिति (वि.सं.)')} required><IssueDateInput required value={editing.issueDate} onChange={(issueDate) => setEditing({ ...editing, issueDate })} calendar={actor?.calendar} t={t} /></Field>
                      <Field label={t('Academic year', 'शैक्षिक वर्ष')}><Select value={editing.academicYear} onChange={(event) => setEditing({ ...editing, academicYear: event.target.value })}>{years.map((year) => <option key={year.id} value={year.id}>{year.label}</option>)}</Select></Field>
                      <Field label={t('If marks are missing at publishing', 'प्रकाशन गर्दा अङ्क छुटेमा')}><MissingRuleSelect t={t} value={editing.missingRule} onChange={(missingRule) => setEditing({ ...editing, missingRule })} /></Field>
                      <div className="mb-3 flex gap-2">
                        <Button type="submit" disabled={pending}><FaCheck aria-hidden />{t('Save', 'सुरक्षित')}</Button>
                        <Button variant="secondary" onClick={() => setEditing(null)}><FaTimes aria-hidden />{t('Cancel', 'रद्द')}</Button>
                      </div>
                    </form>
                  ) : (
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="break-words font-semibold text-ink">{exam.name}</h3>
                        {exam.isCurrent ? (
                          <>
                            <span className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success">
                              <FaStar aria-hidden size={12} />{t('Current exam', 'चालु परीक्षा')}
                            </span>
                            {canEdit && (
                              <button type="button" className="text-xs text-muted underline-offset-2 hover:text-ink hover:underline" disabled={pending} onClick={() => setCurrent(exam, false)}>
                                {t('Clear', 'हटाउनुहोस्')}
                              </button>
                            )}
                          </>
                        ) : canEdit && exam.status === 'ACTIVE' && (
                          <button type="button" className="inline-flex items-center gap-1 text-xs font-semibold text-brand underline-offset-2 hover:underline" disabled={pending} onClick={() => setCurrent(exam, true)}>
                            <FaStar aria-hidden size={12} />{t('Set as current exam', 'चालु परीक्षा बनाउनुहोस्')}
                          </button>
                        )}
                      </div>
                      <div className="mt-3 grid gap-1">
                        <span className="text-xs text-muted">{selectedGrade}</span>
                        {curriculumQuery.loading ? <span className="text-xs text-muted">{t('Loading themes...', 'Loading themes...')}</span> : assignedSubjects.length ? (
                          assignedSubjects.map(({ subject, themes }) => (
                            <span key={subject.id} className="text-sm text-ink">
                              <span className="font-semibold">{subjectName(subject)}:</span>{' '}
                              {themes.map(themeName).join(' · ')}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-muted">{t('No themes added for this grade', 'यस कक्षाका लागि थिम छैन')}</span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                        {exam.issueDate
                          ? <Badge tone="neutral">{t(`Issue date: ${exam.issueDate}`, `जारी मिति: ${exam.issueDate}`)}</Badge>
                          : <Badge tone="warning">{t('No issue date: edit to set one before publishing', 'जारी मिति छैन: प्रकाशन अघि सम्पादन गरी राख्नुहोस्')}</Badge>}
                        {exam.status === 'ARCHIVED' && <Badge tone="warning">{t('Archived', 'संग्रहित')}</Badge>}
                        {canEdit && !publishingQuery.loading && (
                          published === 0
                            ? <Badge tone="neutral">{t(`Not published for ${selectedGrade}`, `${selectedGrade} मा अप्रकाशित`)}</Badge>
                            : fullyPublished
                              ? <Badge tone="success"><FaLock aria-hidden size={11} className="mr-1 inline" />{t(`Published for ${selectedGrade} · marks locked`, `${selectedGrade} मा प्रकाशित · अङ्क लक`)}</Badge>
                              // Results publish for the whole grade at once; this only
                              // appears when students joined the grade after publishing.
                              : <Badge tone="warning"><FaLock aria-hidden size={11} className="mr-1 inline" />{t(`Published · ${gradeStudents - published} new student${gradeStudents - published === 1 ? '' : 's'} still to publish`, `प्रकाशित · ${gradeStudents - published} नयाँ विद्यार्थी बाँकी`)}</Badge>
                        )}
                        <Badge tone="neutral">{missingWorkLabel(t, exam)}</Badge>
                        <Badge tone={assignedGrades.length ? 'success' : 'neutral'}>{assignedGrades.length ? t(`Assigned in ${assignedGrades.length} grades`, `${assignedGrades.length} कक्षामा तोकिएको`) : t('No themes assigned', 'थिम तोकिएको छैन')}</Badge>
                      </div>
                    </div>
                  )}
                  {!isEditing && (
                    <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:max-w-sm sm:flex-wrap sm:justify-end">
                      <Button variant="secondary" className="max-sm:col-span-2" aria-expanded={isThemePanelOpen} aria-controls={`exam-themes-${exam.id}`} onClick={() => setOpenExamId(isThemePanelOpen ? '' : exam.id)}>
                        <FaBookOpen aria-hidden />{t('Themes and teachers', 'थिम र शिक्षक')}
                        {isThemePanelOpen ? <FaChevronUp aria-hidden /> : <FaChevronDown aria-hidden />}
                      </Button>
                      {canEdit && exam.status !== 'ARCHIVED' && !fullyPublished && (
                        <Button className="max-sm:order-first max-sm:col-span-2" onClick={() => setPublishing({ exam, action: 'publish' })} disabled={pending || publishingQuery.loading}>
                          <FaPaperPlane aria-hidden />{published ? t('Publish new students', 'नयाँ विद्यार्थी प्रकाशित') : t('Publish results', 'नतिजा प्रकाशित')}
                        </Button>
                      )}
                      {canEdit && published > 0 && (
                        <Button variant="secondary" className="max-sm:col-span-2" onClick={() => setPublishing({ exam, action: 'unpublish' })} disabled={pending}>
                          <FaUnlock aria-hidden />{t('Unpublish', 'अप्रकाशित')}
                        </Button>
                      )}
                      {canEdit && <>
                      <Button variant="secondary" onClick={() => { setEditing({ id: exam.id, name: exam.name, reportTitle: exam.reportTitle || exam.name, issueDate: exam.issueDate || '', academicYear: exam.academicYear, missingRule: missingRuleValue(exam) }); setShowCreate(false); }} disabled={pending}><FaPen aria-hidden />{t('Edit', 'सम्पादन')}</Button>
                      {exam.status === 'ARCHIVED' ? (
                        <Button variant="secondary" onClick={() => restoreExam(exam)} disabled={pending}>
                          <FaUndo aria-hidden />{t('Restore', 'पुनः सक्रिय')}
                        </Button>
                      ) : (
                        <Button variant="secondary" className="text-danger" onClick={() => deleteExam(exam)} disabled={pending}>
                          <FaTrash aria-hidden />{t('Delete', 'हटाउनुहोस्')}
                        </Button>
                      )}
                      </>}
                    </div>
                  )}
                  </div>
                  {isThemePanelOpen && !isEditing && (
                    <section id={`exam-themes-${exam.id}`} className="mt-4 border-t border-line pt-4" aria-label={`${exam.name} themes`}>
                      {!selectedGrade ? <p className="text-sm text-muted">{t('No grades are configured for this school.', 'No grades are configured for this school.')}</p>
                        : curriculumQuery.loading ? <Spinner label={t('Loading themes...', 'Loading themes...')} />
                          : curriculumQuery.error ? <Alert tone="danger">{curriculumQuery.error}</Alert>
                            : subjects.length ? (
                                <>
                                  <p className="mb-3 text-sm text-muted">{selectedGrade}</p>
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
            description={t('Create an exam for this year, then assign themes from Manage Exams.', 'यस वर्षका लागि परीक्षा सिर्जना गरी परीक्षा व्यवस्थापनबाट थिम तोक्नुहोस्।')}
            action={canEdit && <Button onClick={() => setShowCreate(true)}><FaPlus aria-hidden />{t('Create exam', 'परीक्षा सिर्जना गर्नुहोस्')}</Button>}
          />
        )}
      </Card>
    </>
  );
}

/**
 * Publish one exam for the whole grade, through the shared check: the counts
 * and missing marks are fetched fresh when the dialog opens, so they reflect
 * marks a teacher entered a moment ago.
 */
function ExamPublishDialog({ t, exam, grade, academicYear, onCancel, onConfirm }) {
  const [summary, setSummary] = useState(null);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    casFetch(`/api/cas/results/exam-publishing?${new URLSearchParams({ academicYear, grade, exam: exam.id })}`, { signal: controller.signal })
      .then(setSummary)
      .catch((error) => { if (!controller.signal.aborted) setLoadError(error.message); });
    return () => controller.abort();
  }, [academicYear, grade, exam.id]);

  return (
    <PublishCheckDialog
      t={t}
      title={t(`Publish ${exam.name} for ${grade}?`, `${grade} को ${exam.name} प्रकाशित गर्ने?`)}
      grade={grade}
      check={summary}
      loadError={loadError}
      extraBlocker={summary && !summary.hasThemes ? t(`Add themes to ${exam.name} for ${grade} first (Themes and teachers).`, 'पहिले थिम थप्नुहोस्।') : ''}
      onCancel={onCancel}
      onPublish={onConfirm}
    />
  );
}

/** Select value for an exam's missing-marks rule: 'ABSENT' or 'LEVEL:0'…'LEVEL:4'. */
function missingRuleValue(exam) {
  return exam?.missingWork === 'DEFAULT_LEVEL' ? `LEVEL:${Number(exam.missingWorkLevel) || 0}` : 'ABSENT';
}

function missingRuleBody(value) {
  return value?.startsWith('LEVEL:')
    ? { missingWork: 'DEFAULT_LEVEL', missingWorkLevel: Number(value.slice(6)) || 0 }
    : { missingWork: 'ABSENT', missingWorkLevel: 0 };
}

/** What "Publish anyway" does with marks still missing, chosen per exam. */
function MissingRuleSelect({ t, value, onChange }) {
  return (
    <Select value={value} onChange={(event) => onChange(event.target.value)}>
      <option value="ABSENT">{t('Mark as "Not attended exam" (left out of GPA)', '"परीक्षामा अनुपस्थित" (GPA मा नगनिने)')}</option>
      <option value="LEVEL:0">{t('Give 0 marks', '० अङ्क दिने')}</option>
      {[1, 2, 3, 4].map((level) => (
        <option key={level} value={`LEVEL:${level}`}>{t(`Give level ${level}`, `स्तर ${level} दिने`)}</option>
      ))}
    </Select>
  );
}

/** Unpublish deletes the grade's cards for this exam and unlocks the marks. */
function ExamUnpublishDialog({ t, exam, grade, published, onCancel, onConfirm }) {
  const [checked, setChecked] = useState(false);
  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="exam-unpublish-title">
      <div className="modal-panel">
        <h2 id="exam-unpublish-title" className="text-lg font-semibold text-ink">
          {t(`Unpublish ${exam.name} for ${grade}?`, `${grade} को ${exam.name} अप्रकाशित गर्ने?`)}
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
          <li>{t(`The ${published} published report card${published === 1 ? '' : 's'} for every student in ${grade} are removed. Students and parents stop seeing them.`, `${grade} का ${published} प्रकाशित नतिजा पत्र हट्छन्।`)}</li>
          <li>{t('The marks are kept and unlock, so teachers and the school can correct them.', 'अङ्क सुरक्षित रहन्छन् र सच्याउन खुला हुन्छन्।')}</li>
          <li>{t('When the corrections are done, publish the exam again here.', 'सच्याएपछि यहीँबाट फेरि प्रकाशित गर्नुहोस्।')}</li>
        </ul>
        <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-sm text-ink">
          <input type="checkbox" className="mt-0.5" checked={checked} onChange={(event) => setChecked(event.target.checked)} />
          {t('I understand students and parents will lose access until it is published again.', 'फेरि प्रकाशित नभएसम्म विद्यार्थी र अभिभावकले हेर्न पाउँदैनन् भन्ने बुझेँ।')}
        </label>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onCancel}>{t('Cancel', 'रद्द गर्नुहोस्')}</Button>
          <Button variant="danger" disabled={!checked} onClick={onConfirm}>
            <FaUnlock aria-hidden />{t('Unpublish exam', 'परीक्षा अप्रकाशित गर्नुहोस्')}
          </Button>
        </div>
      </div>
    </div>
  );
}
