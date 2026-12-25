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
import InternalExamReport from '../report/InternalExamReport.js';
import A4Viewport from '../report/A4Viewport.js';
import FilterFold from '../ui/FilterFold.js';
import { AllCardsButtons, CardBar } from '../result/ResultButtons.js';
import { PageHeader, Card, EmptyState, Field, Select, Spinner } from '../ui/Kit.js';

/**
 * Internal Exam → Published Results, laid out like CAS's Published Results:
 * only published report cards, drawn directly below the filters, to review,
 * reprint and correct one by one. Unpublished exams never appear here.
 */
export default function InternalPublishedResultsPage() {
  const { school, years, academicYear, setYearId, lang, t } = useCas();
  const grades = school?.grades || [];
  // Filters are remembered until the page is refreshed.
  const [chosenGrade, setChosenGrade] = useRememberedState('internal-published:grade', '');
  const [section, setSection] = useRememberedState('internal-published:section', '');
  const [exam, setExam] = useRememberedState('internal-published:exam', '');
  const [student, setStudent] = useRememberedState('internal-published:student', '');
  const [search, setSearch] = useRememberedState('internal-published:search', '');
  const [downloading, setDownloading] = useState('');
  const grade = (grades.includes(chosenGrade) && chosenGrade) || grades[0] || '';
  // Only the sections the school has configured for this grade.
  const sections = sectionsForGrade(school?.gradeSections, grade);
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
      ? `/api/cas/internal-exams?${new URLSearchParams({ academicYear: academicYear.id, grade })}`
      : null,
  );
  const publishedExams = (examsQuery.data?.exams || []).filter((item) => item.published);
  const activeExam = publishedExams.some((item) => item.id === exam) ? exam : '';

  const cardsQuery = useCasQuery(
    academicYear?.id && grade
      ? `/api/cas/internal-exams/published?${new URLSearchParams({
          academicYear: academicYear.id,
          grade,
          ...(activeSection ? { section: activeSection } : {}),
          ...(activeExam ? { exam: activeExam } : {}),
          ...(search ? { search } : {}),
          ...(activeStudent ? { student: activeStudent } : {}),
        })}`
      : null,
  );
  const cards = cardsQuery.data || [];
  const [shown, more] = useShowMore(cards, 10, (count) => t(`Show ${count} more`, `थप ${count} हेर्नुहोस्`));

  async function download(list, key) {
    setDownloading(key);
    try {
      await downloadPdfFromPage(printHref(list, lang));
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
          eyebrow={t('Internal Exam', 'आन्तरिक परीक्षा')}
          title={t('Published Results', 'प्रकाशित नतिजा')}
          actions={cards.length > 0 && (
            <AllCardsButtons
              count={cards.length}
              printHref={printHref(cards, lang, true)}
              preparing={downloading === 'all'}
              busy={Boolean(downloading)}
              onDownload={() => download(cards, 'all')}
              t={t}
            />
          )}
        />

        <FilterFold
          startOpen={!cardsQuery.loading && !cards.length}
          summary={[academicYear?.label, grade, activeSection, publishedExams.find((item) => item.id === activeExam)?.name || t('All exams', 'सबै परीक्षा')]}
        >
          <div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-3 xl:grid-cols-6">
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
              <Select value={activeExam} onChange={(event) => setExam(event.target.value)}>
                <option value="">{t('All published exams', 'सबै प्रकाशित परीक्षा')}</option>
                {publishedExams.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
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
          </div>
        </FilterFold>
      </div>

      {cardsQuery.loading ? <Card><Spinner label={t('Loading published report cards...', 'प्रकाशित नतिजा पत्र लोड हुँदैछ...')} /></Card>
        : cardsQuery.error ? <Card><p role="alert" className="text-sm text-danger">{cardsQuery.error}</p></Card>
          : cards.length === 0 ? (
            <Card>
              <EmptyState title={activeSection || activeExam || activeStudent || search
                ? t('No published results match', 'मिल्ने प्रकाशित नतिजा छैन')
                : t('No published results yet', 'प्रकाशित नतिजा छैन')}
              />
            </Card>
          ) : (
            <section className={`space-y-5 ${lang === 'ne' ? 'cas-ne' : ''}`}>
              {shown.map((card) => (
                <article key={card.id}>
                  <CardBar
                    name={studentLabel(card)}
                    correctHref={PUBLISH_KINDS.INTERNAL.screens.correct(card.id)}
                    printHref={printHref([card], lang, true)}
                    preparing={downloading === card.id}
                    busy={Boolean(downloading)}
                    onDownload={() => download([card], card.id)}
                    t={t}
                  />
                  {/* True A4 on every screen; a phone shows it shrunk, not reflowed. */}
                  <A4Viewport><InternalExamReport report={card} lang={lang} /></A4Viewport>
                </article>
              ))}
              {more}
            </section>
          )}
    </>
  );
}

function printHref(cards, lang, print = false) {
  const ids = cards.map((card) => card.id).filter(Boolean);
  if (!ids.length) return '#';
  const query = new URLSearchParams({ ids: ids.join(','), lang: lang === 'ne' ? 'ne' : 'en', ...(print ? { print: '1' } : {}) });
  return `/school/internal-exam/print/published?${query}`;
}

/** The live name and roll number, as the card prints them. */
function studentLabel(card) {
  const name = card.branding?.studentName || card.snapshot?.student?.name || 'Student';
  const roll = card.branding?.studentRoll ?? card.snapshot?.student?.rollNumber;
  const exam = card.snapshot?.examTitle;
  return [roll ? `${name} (Roll ${roll})` : name, exam].filter(Boolean).join('\u00a0· ');
}
