'use client';

import { useEffect, useState } from 'react';
import { useRememberedState } from '@pravyo/ui/rememberedState';
import { BookOpen as FaBookOpen, ChevronLeft as FaChevronLeft, ChevronRight as FaChevronRight } from 'lucide-react';
import { useCas } from '../layout/CasLayout.js';
import { useCasQuery } from '../../lib/client/useCas.js';
import { PageHeader, Card, Field, Select, Alert, Spinner, EmptyState } from '../ui/Kit.js';
import AssessmentBook from './AssessmentBook.js';
import FilterFold from '../ui/FilterFold.js';
import { sectionsForGrade } from '../../lib/assessment/casSections.js';

/**
 * How much of the chosen exam a student's marks cover in this subject (every
 * theme the exam holds): all outcomes scored, some, or none. The dot keeps it
 * readable where a browser ignores <option> colours (phones, macOS).
 */
const MARK_STATUS = {
  complete: { dot: '🟢', className: 'bg-success-line text-ink', en: 'All marks entered', ne: 'सबै अङ्क भरियो', shortEn: 'Done', shortNe: 'पूरा' },
  partial: { dot: '🟡', className: 'bg-warning-line text-ink', en: 'Some marks entered', ne: 'केही अङ्क भरियो', shortEn: 'Partly', shortNe: 'केही' },
  none: { dot: '🔴', className: 'bg-danger-line text-ink', en: 'No marks yet', ne: 'अङ्क भरिएको छैन', shortEn: 'Not yet', shortNe: 'बाँकी' },
};

function markStatus(student) {
  const progress = student?.markProgress;
  if (!progress?.total) return null;
  if (progress.assessed >= progress.total) return 'complete';
  return progress.assessed > 0 ? 'partial' : 'none';
}

/**
 * CAS assessment: learning outcomes only. Attendance and extra activities are
 * not part of CAS; they are recorded per internal exam under
 * Internal Exam → Attendance & Activities.
 */
export default function AssessmentPage() {
  // `api` is the school's or the teacher's API, whichever area this is shown in.
  const { school, academicYear, setYearId, t, api } = useCas();
  // Filters are remembered until the page is refreshed.
  const [chosenGrade, setGrade] = useRememberedState('cas-assessment:grade', '');
  const [subjectId, setSubject] = useRememberedState('cas-assessment:subject', '');
  const [studentId, setStudent] = useRememberedState('cas-assessment:student', '');
  const [chosenSection, setSection] = useRememberedState('cas-assessment:section', '');
  const [chosenTheme, setTheme] = useRememberedState('cas-assessment:theme', '');
  const [examId, setExamId] = useRememberedState('cas-assessment:exam', '');
  const [saving, setSaving] = useState(false);
  // Unsaved pages, by sheet: { draft, label, and where to find it }. Kept when
  // visiting another screen, so moving between students never loses marks.
  const [drafts, setDrafts] = useRememberedState('cas-assessment:drafts', {});
  const isTeacher = api.audience === 'teacher';
  const grades = school?.grades || [];
  // A teacher with a single grade starts in it; anyone else chooses.
  const grade = grades.includes(chosenGrade) ? chosenGrade : (isTeacher && grades.length === 1 ? grades[0] : '');
  const sections = sectionsForGrade(school?.gradeSections, grade);
  // Only live sections: one deleted on the dashboard stops filtering here.
  const section = sections.includes(chosenSection) ? chosenSection : '';
  const examQuery = useCasQuery(
    grade && academicYear?.id
      ? `${api.cas('/exams')}?${new URLSearchParams({ academicYear: academicYear.id, grade })}`
      : null,
  );
  const exams = examQuery.data?.exams || [];
  // Opens on the exam the school marked current in Manage Exams.
  const selectedExam = exams.find((item) => item.id === examId) || exams.find((item) => item.isCurrent) || exams[0];

  const curriculum = useCasQuery(
    grade && academicYear?.id
      ? `${api.cas('/curriculum')}?${new URLSearchParams({ grade, academicYear: academicYear.id })}`
      : null,
  );
  // A teacher is opened to subjects exam by exam, so list only the subjects
  // the school opened to them in the chosen exam (the server already limits
  // the exams and the assignments to theirs).
  const examSubjects = isTeacher && selectedExam
    ? new Set((examQuery.data?.assignments || []).filter((row) => row.exam === selectedExam.id).map((row) => row.subject))
    : null;
  const subjects = (curriculum.data || []).filter((subject) => !examSubjects || examSubjects.has(subject.id));
  const selectedSubject = subjects.find((subject) => subject.id === subjectId);
  const academicStudents = useCasQuery(
    grade && selectedSubject && academicYear?.id
      ? `${api.cas('/students')}?grade=${encodeURIComponent(grade)}&academicYear=${academicYear.id}&subject=${encodeURIComponent(subjectId)}${section ? `&section=${encodeURIComponent(section)}` : ''}${selectedExam ? `&exam=${encodeURIComponent(selectedExam.id)}` : ''}`
      : null,
  );
  const roster = academicStudents.data || [];
  // Green / yellow / red per student for the chosen exam (see MARK_STATUS).
  const statusCounts = roster.reduce((counts, student) => {
    const status = markStatus(student);
    if (status) counts[status] += 1;
    return counts;
  }, { complete: 0, partial: 0, none: 0 });
  const showStatus = roster.some((student) => markStatus(student));
  // Opens on the first student, so arriving from the dashboard (grade, exam
  // and subject already chosen) shows marks straight away; Previous / Next
  // then walk the class.
  const selectedStudent = roster.find((student) => student.id === studentId) || roster[0];
  const studentIndex = selectedStudent ? roster.indexOf(selectedStudent) : -1;
  const themeQuery = useCasQuery(
    selectedSubject && selectedExam
      ? `${api.cas('/themes')}?${new URLSearchParams({ grade, subject: subjectId, exam: selectedExam.id, academicYear: academicYear.id })}`
      : null,
  );
  const themes = themeQuery.data?.themes || [];
  const themeKey = themes.some((theme) => theme.key === chosenTheme)
    ? chosenTheme
    : themes[0]?.key;
  const sheetPath =
    academicYear?.id && selectedSubject && selectedStudent && selectedExam && themeKey !== undefined
      ? `${api.cas('/sheet')}?${new URLSearchParams({
          academicYear: academicYear.id,
          grade,
          subject: subjectId,
          student: selectedStudent.id,
          theme: themeKey,
          exam: selectedExam.id,
        })}`
      : null;
  const sheetQuery = useCasQuery(sheetPath);
  const sheet = sheetQuery.data;
  const loading =
    curriculum.loading ||
    academicStudents.loading ||
    themeQuery.loading ||
    examQuery.loading ||
    sheetQuery.loading;
  const error = curriculum.error || academicStudents.error || themeQuery.error || sheetQuery.error;
  const unsaved = Object.entries(drafts).filter(([path]) => path !== sheetPath);
  const hasUnsaved = unsaved.length > 0;
  useEffect(() => {
    if (!hasUnsaved) return undefined;
    const warn = (event) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasUnsaved]);

  function keepDraft(draft) {
    setDrafts((previous) => {
      const { [sheetPath]: _old, ...rest } = previous;
      if (!draft) return rest;
      return {
        ...rest,
        [sheetPath]: {
          draft,
          label: `${selectedStudent.name} (${t(selectedSubject.titleEn, selectedSubject.titleNe)})`,
          grade, section, subject: subjectId, exam: selectedExam.id, theme: themeKey, student: selectedStudent.id, year: academicYear.id,
        },
      };
    });
  }

  function reopen(item) {
    if (item.year !== academicYear?.id) setYearId(item.year);
    setGrade(item.grade);
    setSection(item.section);
    setExamId(item.exam);
    setSubject(item.subject);
    setTheme(item.theme);
    setStudent(item.student);
  }

  function openStudent(step) {
    const next = roster[studentIndex + step];
    if (!next) return;
    setStudent(next.id);
    window.scrollTo({ top: 0 });
  }

  function resetAcademicForGrade(value) {
    setGrade(value);
    setSubject('');
    setStudent('');
    setSection('');
    setTheme('');
  }

  return (
    <>
      <PageHeader
        title={t('Assessment', 'Assessment')}
        description={t(
          'Record each student’s learning outcomes, theme by theme, for the CAS report card.',
          'CAS नतिजा पत्रका लागि प्रत्येक विद्यार्थीको सिकाइ उपलब्धि, विषयवस्तु अनुसार राख्नुहोस्।',
        )}
      />

          {grade && !examQuery.loading && exams.length === 0 && (
            <Alert tone="warning">
              {isTeacher
                ? t('No exam is open for your marks in this grade. An exam appears here when your school opens it for you, and leaves once its results are published.', 'यस कक्षामा तपाईंका लागि अङ्क प्रविष्टि खुला परीक्षा छैन। विद्यालयले खोलेपछि यहाँ देखिन्छ, नतिजा प्रकाशित भएपछि हट्छ।')
                : 'Create an exam and assign themes in Curriculum before recording marks.'}
            </Alert>
          )}
          <FilterFold
            summary={[grade, section && t(`Section ${section}`, `सेक्सन ${section}`), selectedSubject && t(selectedSubject.titleEn, selectedSubject.titleNe), grade && selectedExam?.name]}
            placeholder={t('Choose grade and subject', 'कक्षा र विषय छान्नुहोस्')}
            startOpen={!selectedSubject}
          >
            <fieldset
              disabled={saving}
              className="grid min-w-0 grid-cols-2 gap-x-3 sm:gap-x-4 lg:grid-cols-4"
            >
              <Field label={t('Grade', 'Grade')}>
                <Select value={grade} onChange={(event) => resetAcademicForGrade(event.target.value)}>
                  <option value="">{t('Choose grade', 'Choose grade')}</option>
                  {grades.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </Select>
              </Field>
              {/* Always shown, so the filter row looks the same for every grade;
                  a grade without sections gets a disabled "No sections". */}
              <Field label={t('Section', 'सेक्सन')}>
                <Select value={section} disabled={!sections.length} onChange={(event) => { setSection(event.target.value); setStudent(''); }}>
                  <option value="">{sections.length ? t('All sections', 'सबै सेक्सन') : t('No sections', 'सेक्सन छैन')}</option>
                  {sections.map((item) => <option key={item} value={item}>{item}</option>)}
                </Select>
              </Field>
              <Field label={t('Exam', 'Exam')}>
                <Select value={selectedExam?.id || ''} disabled={!exams.length} onChange={(event) => { setExamId(event.target.value); setTheme(''); setStudent(''); }}>
                  {!exams.length && <option value="">{isTeacher ? t('No open exam', 'खुला परीक्षा छैन') : 'Create exam in Curriculum'}</option>}
                  {exams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </Select>
              </Field>
              <Field label={t('Subject', 'Subject')}>
                <Select
                  value={selectedSubject ? subjectId : ''}
                  disabled={!subjects.length || curriculum.loading}
                  onChange={(event) => {
                    setSubject(event.target.value);
                    setStudent('');
                    setTheme('');
                  }}
                >
                  <option value="">{t('Choose subject', 'Choose subject')}</option>
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      {t(subject.titleEn, subject.titleNe)}
                    </option>
                  ))}
                </Select>
              </Field>
            </fieldset>
          </FilterFold>

          {unsaved.length > 0 && (
            <Alert tone="warning">
              {t('Not saved yet:', 'सुरक्षित भएको छैन:')}{' '}
              {unsaved.map(([path, item]) => (
                <button key={path} type="button" className="mr-3 min-h-8 font-semibold text-brand underline" disabled={saving} onClick={() => reopen(item)}>
                  {item.label}
                </button>
              ))}
            </Alert>
          )}

          {selectedSubject && (themes.length > 0 || roster.length > 0) && (
            <Card>
              <fieldset disabled={saving} className="grid min-w-0 gap-x-4 lg:grid-cols-2">
              <Field label={t('Theme', 'Theme')}>
                <Select
                  value={themeKey ?? ''}
                  disabled={!themes.length || themeQuery.loading}
                  onChange={(event) => setTheme(event.target.value)}
                >
                  {!themes.length && (
                    <option value="">
                      {selectedSubject && !themeQuery.loading
                        ? t('No theme assigned to this exam', 'No theme assigned to this exam')
                        : t('Choose subject first', 'Choose subject first')}
                    </option>
                  )}
                  {themes.map((theme, index) => (
                    <option key={theme.key} value={theme.key}>
                      {theme.sequence || index + 1}.{' '}
                      {t(theme.titleEn, theme.titleNe) ||
                        theme.titleNe ||
                        t('Learning outcomes', 'Learning outcomes')}
                    </option>
                  ))}
                </Select>
              </Field>
                {/* The student being marked, with the next one a tap away. */}
                <div className="mb-3">
                  <label htmlFor="assessment-student" className="label">
                    {t('Student', 'विद्यार्थी')}
                    {studentIndex >= 0 && <span className="font-normal text-muted"> · {t(`${studentIndex + 1} of ${roster.length}`, `${roster.length} मध्ये ${studentIndex + 1}`)}</span>}
                  </label>
                  <div className="flex items-center gap-2">
                    <button type="button" className="btn-icon btn-secondary h-11 w-11 shrink-0" aria-label={t('Previous student', 'अघिल्लो विद्यार्थी')} disabled={studentIndex <= 0} onClick={() => openStudent(-1)}>
                      <FaChevronLeft aria-hidden size={20} />
                    </button>
                <Select
                  id="assessment-student"
                  value={selectedStudent?.id || ''}
                  disabled={!roster.length || academicStudents.loading}
                  onChange={(event) => setStudent(event.target.value)}
                  className={`min-w-0 flex-1 font-semibold ${MARK_STATUS[markStatus(selectedStudent)]?.className || ''}`}
                >
                  <option value="">{t('Choose student', 'Choose student')}</option>
                  {roster.map((student) => {
                    const status = MARK_STATUS[markStatus(student)];
                    return (
                      <option
                        key={student.id}
                        value={student.id}
                        className={status?.className || ''}
                        title={status ? t(status.en, status.ne) : undefined}
                      >
                        {status ? `${status.dot} ` : ''}
                        {student.rollNumber ? `${student.rollNumber} - ` : ''}
                        {student.name}
                        {status ? ` (${student.markProgress.assessed}/${student.markProgress.total})` : ''}
                      </option>
                    );
                  })}
                </Select>
                    <button type="button" className="btn-icon btn-secondary h-11 w-11 shrink-0 max-sm:hidden" aria-label={t('Next student', 'अर्को विद्यार्थी')} disabled={studentIndex < 0 || studentIndex >= roster.length - 1} onClick={() => openStudent(1)}>
                      <FaChevronRight aria-hidden size={20} />
                    </button>
                  </div>
                </div>
              </fieldset>
            {showStatus && (
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted" aria-live="polite">
                <span className="max-sm:hidden">{t(`Marks for ${selectedExam?.name || 'this exam'}, all themes:`, `${selectedExam?.name || 'यो परीक्षा'} का अङ्क, सबै थिम:`)}</span>
                {Object.entries(MARK_STATUS).map(([key, status]) => (
                  <span key={key} className="inline-flex items-center gap-1">
                    <span aria-hidden>{status.dot}</span>
                    <span className="max-sm:hidden">{t(status.en, status.ne)}</span>
                    <span className="sm:hidden">{t(status.shortEn, status.shortNe)}</span> ({statusCounts[key]})
                  </span>
                ))}
              </p>
            )}
          </Card>
          )}

          {error && <Alert tone="danger">{error}</Alert>}
          {loading && <Spinner label={t('Loading assessment book...', 'Loading assessment book...')} />}
          {!loading && !error && !sheet && (
            <Card>
              <EmptyState
                icon={FaBookOpen}
                title={
                  grade && !subjects.length
                    ? t('No curriculum for this grade', 'No curriculum for this grade')
                    : selectedSubject && !themeQuery.loading && !themes.length
                      ? t(
                          'No themes are assigned to this exam in this subject',
                          'No themes are assigned to this exam in this subject',
                        )
                      : selectedSubject && !roster.length
                        ? t(
                            'No students enrolled in this grade and year',
                            'No students enrolled in this grade and year',
                          )
                        : t("Open a student's assessment book", "Open a student's assessment book")
                }
                description={
                  selectedSubject && !themeQuery.loading && !themes.length
                    ? t(
                        'In Curriculum, assign a saved theme to this exam.',
                        'In Curriculum, assign a saved theme to this exam.',
                      )
                    : t(
                        'Choose the grade, subject, theme and student above. Each student has a separate record.',
                        'Choose the grade, subject, theme and student above. Each student has a separate record.',
                      )
                }
              />
            </Card>
          )}
          {sheet && (
            <AssessmentBook
              key={sheetPath}
              sheet={sheet}
              t={t}
              cachedDraft={drafts[sheetPath]?.draft}
              onDraftChange={keepDraft}
              onNext={studentIndex >= 0 && studentIndex < roster.length - 1 ? () => openStudent(1) : undefined}
              onSavingChange={setSaving}
              onSaved={(saved) => {
                keepDraft(null);
                sheetQuery.setData(saved);
                // Recolour this student in the list (green / yellow / red).
                academicStudents.reload();
              }}
            />
          )}
    </>
  );
}
