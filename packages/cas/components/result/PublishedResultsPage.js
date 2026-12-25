'use client';

import { useState } from 'react';
import { useRememberedState } from '@pravyo/ui/rememberedState';
import { showMessage } from '@pravyo/ui/dialogs';
import useShowMore from '@pravyo/ui/showMore';
import StudentSearchBox from '../ui/StudentSearchBox.js';
import { useCas } from '../layout/CasLayout.js';
import { useCasQuery } from '../../lib/client/useCas.js';
import { downloadPdfFromPage } from '../../lib/client/pdfDownload.js';
import { PUBLISH_KINDS } from '../../lib/client/publishGrades.js';
import { sectionsForGrade } from '../../lib/assessment/casSections.js';
import ReportCard from '../report/ReportCard.js';
import FilterFold from '../ui/FilterFold.js';
import A4Viewport from '../report/A4Viewport.js';
import { AllCardsButtons, CardBar } from './ResultButtons.js';
import {
  PageHeader, Card, EmptyState, Field, Select, Spinner,
} from '../ui/Kit.js';

// CAS results are always drawn in the Classic layout, whatever format an
// older card was stored with. Internal exams have their own Modern card.
const format = 'CLASSIC';
// Cards that belong to no exam: the whole-year final result.
const WHOLE_YEAR = 'WHOLE_YEAR';

/**
 * Published report cards are rendered directly below the filters. This is a
 * review and reprint surface, not a register that makes staff open each card
 * one at a time.
 */
export default function PublishedResultsPage() {
  const { school, years, academicYear, setYearId, lang, t } = useCas();
  const grades = school?.grades || [];
  // Filters are remembered until the page is refreshed.
  const [chosenGrade, setChosenGrade] = useRememberedState('cas-published:grade', '');
  const [section, setSection] = useRememberedState('cas-published:section', '');
  const [exam, setExam] = useRememberedState('cas-published:exam', '');
  const [student, setStudent] = useRememberedState('cas-published:student', '');
  const [search, setSearch] = useRememberedState('cas-published:search', '');
  const [showAssessedThemes, setShowAssessedThemes] = useRememberedState('cas-published:show-themes', false);
  const [downloading, setDownloading] = useState('');
  const grade = (grades.includes(chosenGrade) && chosenGrade) || grades[0] || '';
  // Live sections plus any a published card was issued under, so results
  // for a section deleted since stay findable here.
  const sectionsQuery = useCasQuery(
    academicYear?.id && grade
      ? `/api/cas/reports/sections?${new URLSearchParams({ academicYear: academicYear.id, grade })}`
      : null,
  );
  const sections = sectionsQuery.data || sectionsForGrade(school?.gradeSections, grade);
  const activeSection = sections.includes(section) ? section : '';

  // The grade's students (in the chosen section), roll order, for the Student dropdown.
  const studentsQuery = useCasQuery(
    academicYear?.id && grade
      ? `/api/cas/students?${new URLSearchParams({ academicYear: academicYear.id, grade, ...(activeSection ? { section: activeSection } : {}) })}`
      : null,
  );
  const studentOptions = Array.isArray(studentsQuery.data) ? studentsQuery.data : [];
  const activeStudent = studentOptions.some((item) => item.id === student) ? student : '';

  const examsQuery = useCasQuery(
    academicYear?.id && grade
      ? `/api/cas/exams?${new URLSearchParams({ academicYear: academicYear.id, grade, includeArchived: 'true' })}`
      : null,
  );
  const reportsQuery = useCasQuery(
    academicYear?.id && grade
      ? `/api/cas/reports?${new URLSearchParams({
          academicYear: academicYear.id,
          grade,
          status: 'PUBLISHED',
          ...(activeSection ? { section: activeSection } : {}),
          ...(exam ? { exam } : {}),
          ...(search ? { search } : {}),
          ...(activeStudent ? { student: activeStudent } : {}),
        })}`
      : null,
  );
  const reports = reportsQuery.data || [];
  const [shown, more] = useShowMore(reports, 10, (count) => t(`Show ${count} more`, `थप ${count} हेर्नुहोस्`));
  const examOptions = examsQuery.data?.exams || [];

  async function download(list, key) {
    setDownloading(key);
    try {
      await downloadPdfFromPage(publishedHref(list, lang, false, format));
    } catch (error) {
      await showMessage({ title: t('The PDF could not be made', 'PDF बन्न सकेन'), message: error.message });
    } finally {
      setDownloading('');
    }
  }

  function changeGrade(value) {
    setChosenGrade(value);
    setSection('');
    setExam('');
    setStudent('');
  }

  return (
    <>
      <div className="cas-print-hide">
        <PageHeader
          title={t('Published Results', 'प्रकाशित नतिजा')}
          actions={reports.length > 0 && (
            <AllCardsButtons
              count={reports.length}
              printHref={publishedHref(reports, lang, true, format)}
              preparing={downloading === 'all'}
              busy={Boolean(downloading)}
              onDownload={() => download(reports, 'all')}
              t={t}
            />
          )}
        />

        <FilterFold
          startOpen={!reportsQuery.loading && !reports.length}
          summary={[academicYear?.label, grade, activeSection, examOptions.find((item) => item.id === exam)?.name || (exam === WHOLE_YEAR ? t('Whole year', 'पूरा वर्ष') : t('All exams', 'सबै परीक्षा'))]}
        >
          <div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-4 xl:grid-cols-7">
            <Field label={t('Academic year', 'शैक्षिक वर्ष')}>
              <Select value={academicYear?.id || ''} onChange={(event) => { setYearId(event.target.value); setSection(''); setExam(''); setStudent(''); }}>
                {years.map((year) => <option key={year.id} value={year.id}>{year.label}</option>)}
              </Select>
            </Field>
            <Field label={t('Grade', 'कक्षा')}>
              <Select value={grade} onChange={(event) => changeGrade(event.target.value)}>
                {grades.map((item) => <option key={item} value={item}>{item}</option>)}
              </Select>
            </Field>
            {sections.length > 0 && (
              <Field label={t('Section', 'सेक्सन')}>
                <Select value={activeSection} onChange={(event) => { setSection(event.target.value); setStudent(''); }}>
                  <option value="">{t('All sections', 'सबै सेक्सन')}</option>
                  {sections.map((item) => <option key={item} value={item}>{item}</option>)}
                </Select>
              </Field>
            )}
            <Field label={t('Exam', 'परीक्षा')} className={sections.length ? '' : 'max-sm:col-span-2 xl:col-span-2'}>
              <Select value={exam} onChange={(event) => setExam(event.target.value)}>
                <option value="">{t('All exams', 'सबै परीक्षा')}</option>
                {examOptions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                <option value={WHOLE_YEAR}>{t('Whole year (final result)', 'पूरा वर्ष (अन्तिम नतिजा)')}</option>
              </Select>
            </Field>
            {/* Not a <label>, so picking a suggestion does not reopen the list. */}
            <div className="col-span-2 mb-3 block">
              <span className="label">{t('Student', 'विद्यार्थी')}</span>
              <StudentSearchBox
                t={t}
                students={studentOptions}
                loading={studentsQuery.loading}
                studentId={activeStudent}
                search={search}
                onSelectStudent={setStudent}
                onSearch={setSearch}
              />
            </div>
            <Field label={t('Display', 'देखाउने')} className="max-lg:col-span-2">
              <label className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium text-ink">
                <input type="checkbox" className="h-4 w-4 accent-[var(--brand-primary)]" checked={showAssessedThemes} onChange={(event) => setShowAssessedThemes(event.target.checked)} />
                {t('Show assessed themes', 'मूल्याङ्कन भएका थिम देखाउनुहोस्')}
              </label>
            </Field>
          </div>
        </FilterFold>
      </div>

      {reportsQuery.loading ? <Card><Spinner label={t('Loading published report cards...', 'प्रकाशित नतिजा पत्र लोड हुँदैछ...')} /></Card>
        : reportsQuery.error ? <Card><p role="alert" className="text-sm text-danger">{reportsQuery.error}</p></Card>
          : reports.length === 0 ? (
            <Card>
              <EmptyState title={activeSection || exam || activeStudent || search
                ? t('No published results match', 'मिल्ने प्रकाशित नतिजा छैन')
                : t('No published results yet', 'प्रकाशित नतिजा छैन')}
              />
            </Card>
          )
            : <section className="space-y-5">
              {shown.map((report) => (
                <article key={report.id}>
                  <CardBar
                    name={studentLabel(report)}
                    // A whole-year card has no exam, so no marks of its own to correct.
                    correctHref={report.exam ? PUBLISH_KINDS.CAS.screens.correct(report.id) : ''}
                    printHref={publishedHref([report], lang, true, format)}
                    preparing={downloading === report.id}
                    busy={Boolean(downloading)}
                    onDownload={() => download([report], report.id)}
                    t={t}
                  />
                  {showAssessedThemes && <div className="cas-print-hide mx-auto mb-3 max-w-[210mm]"><Card title={t('Assessed themes', 'मूल्याङ्कन भएका थिम')}>{themeSummary(report.snapshot?.selectedThemes, t)}</Card></div>}
                  {/* True A4 on every screen; a phone shows it shrunk, not reflowed. */}
                  <A4Viewport><ReportCard report={report} lang={lang} format={format || undefined} /></A4Viewport>
                </article>
              ))}
              {more}
            </section>}
    </>
  );
}

function publishedHref(reports, lang, print = false, format = '') {
  const ids = reports.map((report) => report.id).filter(Boolean);
  if (!ids.length) return '#';

  const query = new URLSearchParams({
    ids: ids.join(','),
    lang: lang === 'ne' ? 'ne' : 'en',
    ...(format ? { format } : {}),
    ...(print ? { print: '1' } : {}),
  });
  return `/school/cas/print/published?${query}`;
}

function studentLabel(report) {
  const student = report.snapshot?.student || {};
  const name = student.name || 'Student';
  return student.rollNumber ? `${name} (Roll ${student.rollNumber})` : name;
}

function themeSummary(themes, t) {
  if (!Array.isArray(themes) || themes.length === 0) return <p className="text-sm text-muted">{t('No theme record was saved with this result.', 'यो नतिजासँग थिम सुरक्षित छैन।')}</p>;
  return (
    <ul className="space-y-1 text-sm">
      {themes.map((theme, index) => (
        <li key={`${theme.assignment || theme.themeKey || 'theme'}-${index}`}>
          <span className="font-semibold text-ink">{theme.subjectTitle || 'Subject'}:</span>{' '}
          {theme.themeTitle || theme.themeKey || 'Theme'}
        </li>
      ))}
    </ul>
  );
}
