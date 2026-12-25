'use client';

import { useState } from 'react';
import { askConfirm } from '@pravyo/ui/dialogs';
import { Award, CalendarDays, ClipboardList, ListChecks, Plus as FaPlus } from 'lucide-react';
import { useCas } from '../layout/CasLayout.js';
import { useCasMutation } from '../../lib/client/useCas.js';
import { Alert, Button, Card, EmptyState, PageHeader, Spinner } from '../ui/Kit.js';
import { EMPTY_EXAM_FORM, InternalExamFields, examBody } from './InternalExamForm.js';
import { InternalExamFilterBar, useInternalExamFilters } from './InternalExamFilters.js';
import InternalAssessmentConfiguration from './InternalAssessmentConfiguration.js';
import InternalGradingScale from './InternalGradingScale.js';
import InternalActivitiesConfiguration from './InternalActivitiesConfiguration.js';
import InternalExamRow from './InternalExamRow.js';
import InternalExamTeachersPanel from './InternalExamTeachersPanel.js';

/**
 * Manage internal exams, in four tabs:
 *   Exams         school-wide exams, created once for every grade; each grade
 *                 enters marks and publishes on its own
 *   Assessment    the school-wide TH / INT structure every exam of every grade uses
 *   Extra Activities the school's own activities, each with full marks
 *   Grading scale the 50-mark scale and the percentage scale (read-only)
 */
export default function InternalExamsPage() {
  const { actor, t } = useCas();
  const filters = useInternalExamFilters({ withSection: false });
  const { academicYear, grade, exams, examsQuery } = filters;
  const { run, pending, error, success } = useCasMutation();
  // null = closed, 'new' = create form, an exam id = editing that exam.
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_EXAM_FORM);
  // The exam whose subject teachers are open, like CAS's teacher access panel.
  const [teachersFor, setTeachersFor] = useState(null);
  const canEdit = actor?.role === 'SCHOOL_ADMIN';
  const [tab, setTab] = useState('exams');
  const tabs = [
    { id: 'exams', icon: CalendarDays, label: t('Exams', 'परीक्षा') },
    ...(canEdit ? [
      { id: 'assessment', icon: ClipboardList, label: t('Assessment', 'मूल्याङ्कन') },
      { id: 'activities', icon: ListChecks, label: t('Extra Activities', 'अतिरिक्त क्रियाकलाप') },
    ] : []),
    { id: 'grading', icon: Award, label: t('Grading scale', 'ग्रेडिङ स्केल') },
  ];
  const activeTab = tabs.some((item) => item.id === tab) ? tab : 'exams';

  function open(exam) {
    if (!exam) {
      setForm(EMPTY_EXAM_FORM);
      setEditing('new');
      return;
    }
    setForm({
      name: exam.name,
      reportTitle: exam.reportTitle || '',
      issueDate: exam.issueDate,
    });
    setEditing(exam.id);
  }

  async function save(event) {
    event.preventDefault();
    const body = examBody(form);
    const result = editing === 'new'
      ? await run('/api/cas/internal-exams', { method: 'POST', body: { ...body, academicYear: academicYear.id, grade } }, { successMessage: t(`${form.name} created for every grade`, `${form.name} सबै कक्षाका लागि सिर्जना भयो`) })
      : await run('/api/cas/internal-exams', { method: 'PATCH', body: { ...body, id: editing } }, { successMessage: t('Exam saved for every grade', 'परीक्षा सबै कक्षाका लागि सुरक्षित भयो') });
    if (result.ok) {
      setEditing(null);
      examsQuery.reload();
    }
  }

  async function remove(exam) {
    if (!(await askConfirm({
      title: t(`Delete ${exam.name} from every grade?`, `${exam.name} सबै कक्षाबाट मेटाउने?`),
      message: t('Every mark, attendance and activity entered for it is deleted too, in every grade.', 'सबै कक्षाका यसका अङ्क, हाजिरी र क्रियाकलाप पनि मेटिन्छन्।'),
      confirmLabel: t('Delete exam', 'परीक्षा मेटाउनुहोस्'),
      cancelLabel: t('Cancel', 'रद्द गर्नुहोस्'),
    }))) return;
    const result = await run('/api/cas/internal-exams', { method: 'DELETE', body: { id: exam.id } }, { successMessage: t('Exam deleted', 'परीक्षा मेटियो') });
    if (result.ok) examsQuery.reload();
  }

  /** An unpublished exam still on its published structure follows the current one again. */
  async function applyCurrentStructure(exam) {
    const result = await run('/api/cas/internal-exams/scheme', { method: 'POST', body: { exam: exam.id } }, {
      successMessage: t(`${exam.name} now uses the current assessment structure.`, `${exam.name} ले अब हालको मूल्याङ्कन संरचना प्रयोग गर्छ।`),
    });
    if (result.ok) examsQuery.reload();
  }

  const examForm = editing && (
    <form onSubmit={save}>
      <InternalExamFields form={form} setForm={setForm} academicYear={academicYear} calendar={actor?.calendar} t={t} />
      <p className="mt-2 text-sm text-muted">
        {editing === 'new'
          ? t('This exam is created for every grade of the school.', 'यो परीक्षा विद्यालयका सबै कक्षाका लागि सिर्जना हुन्छ।')
          : t('This changes for every grade.', 'यो सबै कक्षामा परिवर्तन हुन्छ।')}
      </p>
      <div className="mt-3 flex gap-2">
        <Button type="submit" disabled={pending}>{pending ? t('Saving…', 'सुरक्षित हुँदैछ…') : t('Save exam', 'परीक्षा सुरक्षित गर्नुहोस्')}</Button>
        <Button variant="secondary" onClick={() => setEditing(null)}>{t('Cancel', 'रद्द')}</Button>
      </div>
    </form>
  );

  return (
    <>
      <PageHeader
        eyebrow={t('Internal Exam', 'आन्तरिक परीक्षा')}
        title={t('Manage Exams', 'परीक्षा व्यवस्थापन')}
        actions={activeTab === 'exams' && canEdit && grade && editing !== 'new' && (
          <Button onClick={() => open(null)}><FaPlus aria-hidden /> {t('Create exam', 'परीक्षा सिर्जना')}</Button>
        )}
      />
      <div className="tabs mb-4 max-sm:[&_svg]:hidden" role="tablist" aria-label={t('Manage Exams sections', 'परीक्षा व्यवस्थापन खण्ड')}>
        {tabs.map(({ id, icon: Icon, label }) => (
          <button key={id} type="button" role="tab" className="tab" aria-selected={activeTab === id} onClick={() => setTab(id)}>
            <Icon size={15} aria-hidden /> {label}
          </button>
        ))}
      </div>
      {activeTab === 'exams' && <InternalExamFilterBar filters={filters} t={t} showExam={false} withSection={false} />}
      <Alert tone="danger">{error}</Alert>
      <Alert tone="success">{success}</Alert>

      {activeTab === 'assessment' && <InternalAssessmentConfiguration />}
      {activeTab === 'activities' && <InternalActivitiesConfiguration t={t} />}
      {activeTab === 'grading' && <InternalGradingScale t={t} />}

      {activeTab === 'exams' && (
        <>
          {editing === 'new' && <Card title={t('New exam', 'नयाँ परीक्षा')}>{examForm}</Card>}
          <Card>
            {examsQuery.loading ? <Spinner label={t('Loading exams…', 'परीक्षा लोड हुँदैछ…')} />
              : !exams.length ? <EmptyState title={t('No internal exams yet', 'आन्तरिक परीक्षा छैन')} />
                : (
                  <div className="divide-y divide-line">
                    {exams.map((exam) => (
                      <div key={exam.id} className="py-4 first:pt-0 last:pb-0">
                        {editing === exam.id ? examForm : (
                          <InternalExamRow
                            exam={exam}
                            calendar={actor?.calendar}
                            pending={pending}
                            open={teachersFor === exam.id}
                            onToggle={() => setTeachersFor(teachersFor === exam.id ? null : exam.id)}
                            onMarks={() => filters.setExam(exam.id)}
                            onEdit={() => open(exam)}
                            onDelete={() => remove(exam)}
                            onUseCurrent={() => applyCurrentStructure(exam)}
                            t={t}
                          />
                        )}
                        {teachersFor === exam.id && editing !== exam.id && (
                          <div id={`exam-teachers-${exam.id}`}><InternalExamTeachersPanel exam={exam} t={t} /></div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
          </Card>
        </>
      )}
    </>
  );
}
