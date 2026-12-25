'use client';

import { useState } from 'react';
import { useRememberedState } from '@pravyo/ui/rememberedState';
import Link from 'next/link';
import { Calculator as FaCalculator, Download as FaDownload, Eye as FaEye, FileText as FaFileAlt, Printer as FaPrint, Search as FaSearch, Send as FaPaperPlane } from 'lucide-react';
import { DEFAULT_CAS_EXAM_TERM } from '@pravyo/core/casExamTerms';
import { showMessage } from '@pravyo/ui/dialogs';
import ListTabs from '@pravyo/ui/listTabs';
import OptionsMenu from '@pravyo/ui/optionsMenu';
import { useCas } from '../layout/CasLayout.js';
import { useCasQuery } from '../../lib/client/useCas.js';
import { downloadPdfFromPage } from '../../lib/client/pdfDownload.js';
import {
  PageHeader, Card, Button, Field, Select, Alert, Spinner, EmptyState,
} from '../ui/Kit.js';
import useIsPhone from '@pravyo/ui/useIsPhone';
import FilterFold from '../ui/FilterFold.js';
import A4Viewport from '../report/A4Viewport.js';
import ReportCard, { DEFAULT_REPORT_FORMAT } from '../report/ReportCard.js';
import { gpaText } from '../report/reportText.js';
import CreditHoursNotice from './CreditHoursNotice.js';
import PhoneCalculation from './PhoneCalculation.js';
import { FinalSummaryTable, ThemeCalculationTable } from './ResultTables.js';
import { RESULT_SHEET_UNAVAILABLE, subjectsNeedingCreditHours } from '../../lib/assessment/casResultSheet.js';
import { sectionsForGrade } from '../../lib/assessment/casSections.js';

const FILTERS = [
  { key: 'ALL', en: 'All', ne: 'सबै' },
  { key: 'PUBLISHED', en: 'Published', ne: 'प्रकाशित' },
  { key: 'PREVIEW', en: 'Not published', ne: 'अप्रकाशित' },
  { key: 'NOT_ASSESSED', en: 'Not assessed', ne: 'मूल्याङ्कन भएन' },
];

/**
 * Student Result — every student's report card for a grade and academic year.
 *
 * A place to check, print and download cards. Publishing and unpublishing
 * happen only on Publish results, a whole exam for a whole grade at a time,
 * with the missing-marks check there. Ticking students only chooses what to
 * print or download. Each card offers only what concerns
 * that one sheet: its calculation, print and download.
 *
 * Every academic year stays here. Choosing an earlier year shows that year's
 * results exactly as they were published, including students who have since
 * been promoted, graduated or transferred.
 */
export default function StudentResultPage() {
  const { school, years, academicYear, setYearId, actor, lang, t } = useCas();
  const isPhone = useIsPhone();
  const grades = school?.grades || [];
  const isSchool = actor?.role === 'SCHOOL_ADMIN';

  // Filters are remembered until the page is refreshed, so returning to this
  // screen shows the same result view.
  const [chosenGrade, setGrade] = useRememberedState('cas-result:grade', '');
  const [chosenSection, setSection] = useRememberedState('cas-result:section', '');
  const examTerm = DEFAULT_CAS_EXAM_TERM;
  const [examId, setExamId] = useRememberedState('cas-result:exam', '');
  const [chosenThemeAssignmentIds, setChosenThemeAssignmentIds] = useRememberedState('cas-result:themes', null);
  // CAS results are always Classic; the Modern card belongs to internal exams.
  const format = DEFAULT_REPORT_FORMAT;
  const [search, setSearch] = useRememberedState('cas-result:search', '');
  const [filter, setFilter] = useRememberedState('cas-result:status', 'ALL');
  const [selected, setSelected] = useState(new Set());
  const [workings, setWorkings] = useState(new Set());
  // Report cards are A4 sheets; rendering one per student made the list one
  // page tall per pupil. Each opens on demand, printing is unaffected.
  const [previews, setPreviews] = useState(new Set());
  const [downloading, setDownloading] = useState('');
  const grade = (grades.includes(chosenGrade) && chosenGrade) || grades[0] || '';
  const sections = sectionsForGrade(school?.gradeSections, grade);
  // Only live sections: one deleted on the dashboard stops filtering here.
  const section = sections.includes(chosenSection) ? chosenSection : '';
  const examsQuery = useCasQuery(academicYear?.id && grade
    ? `/api/cas/exams?${new URLSearchParams({ academicYear: academicYear.id, grade, includeArchived: 'true' })}` : null);
  const exams = examsQuery.data?.exams || [];
  const assignments = examsQuery.data?.assignments || [];
  const curriculumQuery = useCasQuery(grade ? `/api/cas/curriculum?grade=${encodeURIComponent(grade)}` : null);
  const subjects = curriculumQuery.data || [];
  // Opens on the exam the school marked current in Manage Exams.
  const selectedExam = exams.find((item) => item.id === examId) || exams.find((item) => item.isCurrent) || exams[0];
  const currentExamThemeAssignmentIds = assignments
    .filter((assignment) => assignment.exam === selectedExam?.id)
    .map((assignment) => assignment.id);
  // A result starts with, and displays, the themes assessed in the selected
  // exam only. Each terminal result is a separate, explicit report scope.
  // A remembered choice only keeps themes that still belong to this exam.
  const themeAssignmentIds = chosenThemeAssignmentIds
    ? chosenThemeAssignmentIds.filter((id) => currentExamThemeAssignmentIds.includes(id))
    : currentExamThemeAssignmentIds;
  // Keep the result scope explicit, but arrange its choices like the school
  // marksheet: subjects are columns and themes are rows. A subject can have
  // more than one assessment for a theme, so a cell retains every match.
  const themeSelections = assignments
    .filter((assignment) => assignment.exam === selectedExam?.id)
    .map((assignment) => {
      const subject = subjects.find((row) => row.id === assignment.subject);
      const theme = subject?.themes?.find((row) => row.key === assignment.themeKey);
      const sourceExam = exams.find((exam) => exam.id === assignment.exam);
      return {
        assignment,
        subject,
        theme,
        sourceExam,
        themeName: theme?.titleEn || theme?.titleNe || assignment.themeKey,
        sequence: Number(theme?.sequence) || Number.MAX_SAFE_INTEGER,
      };
    });
  const matrixSubjects = subjects.filter((subject) =>
    themeSelections.some((selection) => selection.assignment.subject === subject.id));
  const themeRowsByKey = new Map();
  themeSelections.forEach((selection) => {
    // Theme titles can differ by subject (for example English Theme 1 and
    // Nepali Theme 1), but their sequence is the shared row teachers use.
    const key = String(selection.sequence);
    if (!themeRowsByKey.has(key)) {
      themeRowsByKey.set(key, {
        key,
        sequence: selection.sequence,
        themeKey: selection.assignment.themeKey,
        selectionsBySubject: new Map(),
      });
    }
    const row = themeRowsByKey.get(key);
    const subjectSelections = row.selectionsBySubject.get(selection.assignment.subject) || [];
    subjectSelections.push(selection);
    row.selectionsBySubject.set(selection.assignment.subject, subjectSelections);
  });
  const themeRows = [...themeRowsByKey.values()].sort((left, right) =>
    left.sequence - right.sequence || left.themeKey.localeCompare(right.themeKey));
  const resultMode = 'EXAM';
  const includePrevious = false;
  const cardsPath = academicYear?.id && grade && !examsQuery.loading && selectedExam && themeAssignmentIds.length
    ? `/api/cas/results/cards?${new URLSearchParams({
        academicYear: academicYear.id,
        grade,
        ...(section ? { section } : {}),
        format,
        examTerm,
        resultMode,
        examId: selectedExam.id,
        includePrevious,
        themeAssignmentIds: themeAssignmentIds.join(','),
      })}`
    : null;
  const { data, loading, error: loadError } = useCasQuery(cardsPath);

  const students = data?.students || [];
  const counts = Object.fromEntries(FILTERS.map((item) => [
    item.key,
    item.key === 'ALL' ? students.length : students.filter((s) => s.status === item.key).length,
  ]));
  const query = search.trim().toLowerCase();
  const visible = students.filter((student) =>
    (filter === 'ALL' || student.status === filter) &&
    (!query || student.name.toLowerCase().includes(query) || String(student.rollNumber) === query));
  const visibleCards = visible.filter((student) => student.report);
  const chosen = visibleCards.filter((student) => selected.has(student.id));
  // Print and download apply to the ticked students, or to everyone in view.
  // (Publishing is always for the whole grade, on Publish results.)
  const scope = chosen.length ? chosen : visibleCards;
  // What publishing will ask for: only this exam's subjects, on cards that are
  // not published yet (a published card keeps what it printed).
  const waiting = new Map(students
    .filter((student) => student.status === 'PREVIEW')
    .flatMap((student) => student.report.snapshot.subjects)
    .filter((subject) => subject.outcomeCount > 0)
    .map((subject) => [subject.subjectId, subject]));
  const missingCredits = subjectsNeedingCreditHours([...waiting.values()], grade);

  function resetView() {
    setSelected(new Set());
    setWorkings(new Set());
    setPreviews(new Set());
  }

  function changeExam(value) {
    setExamId(value);
    setChosenThemeAssignmentIds(null);
    resetView();
  }

  function toggleResultTheme(assignmentId) {
    const next = new Set(themeAssignmentIds);
    if (next.has(assignmentId)) next.delete(assignmentId);
    else next.add(assignmentId);
    setChosenThemeAssignmentIds([...next]);
    resetView();
  }

  function printUrl(ids, print) {
    const params = new URLSearchParams({
      academicYear: academicYear?.id || '',
      grade,
      ...(section ? { section } : {}),
      format,
      lang,
      examTerm,
      resultMode,
      ...(resultMode === 'EXAM' && selectedExam ? { examId: selectedExam.id } : {}),
      includePrevious,
      themeAssignmentIds: themeAssignmentIds.join(','),
      ...(ids.length ? { students: ids.join(',') } : {}),
      ...(print ? { print: '1' } : {}),
    });
    return `/school/cas/print/results?${params}`;
  }

  /** Print opens the cards with the print dialog; download saves a PDF file. */
  async function openPrint(targets, download, key) {
    const everyone = targets.length === students.filter((s) => s.report).length;
    const ids = everyone ? [] : targets.map((s) => s.id);
    if (!download) {
      window.open(printUrl(ids, true), '_blank', 'noopener');
      return;
    }
    setDownloading(key);
    try {
      await downloadPdfFromPage(printUrl(ids, false));
    } catch (error) {
      await showMessage({ title: t('The PDF could not be made', 'PDF बन्न सकेन'), message: error.message });
    } finally {
      setDownloading('');
    }
  }

  function toggle(set, setter, id) {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setter(next);
  }

  const scopeLabel = chosen.length
    ? t(`${chosen.length} selected`, `${chosen.length} छानिएका`)
    : visibleCards.length === students.filter((s) => s.report).length
      ? t('all', 'सबै')
      : t(`${visibleCards.length} shown`, `देखिएका ${visibleCards.length}`);

  return (
    <>
      <PageHeader
        title={t('Student Result', 'विद्यार्थी नतिजा')}
        actions={isSchool && selectedExam && selectedExam.status !== 'ARCHIVED' && (
          <Link href={`/school/cas/exams/publish?exam=${selectedExam.id}`} className="btn btn-primary"><FaPaperPlane aria-hidden />{t('Publish results', 'नतिजा प्रकाशन')}</Link>
        )}
      />

      <FilterFold startOpen summary={[academicYear?.label, grade, section, selectedExam?.name]}>
        <div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-4">
          <Field label={t('Academic year', 'शैक्षिक वर्ष')}>
            <Select
              value={academicYear?.id || ''}
              onChange={(event) => { setYearId(event.target.value); setSection(''); setExamId(''); setChosenThemeAssignmentIds(null); resetView(); }}
            >
              {(years || []).map((year) => (
                <option key={year.id} value={year.id}>
                  {year.label}{year.status === 'ACTIVE' ? '' : ` (${t('past', 'विगत')})`}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('Grade', 'कक्षा')}>
            <Select value={grade} onChange={(event) => { setGrade(event.target.value); setSection(''); setExamId(''); setChosenThemeAssignmentIds(null); resetView(); }}>
              {grades.length === 0 && <option value="">{t('No grades', 'कक्षा छैन')}</option>}
              {grades.map((item) => <option key={item} value={item}>{item}</option>)}
            </Select>
          </Field>
          {sections.length > 0 && <Field label={t('Section', 'सेक्सन')}>
            <Select value={section} onChange={(event) => { setSection(event.target.value); resetView(); }}>
              <option value="">{t('All sections', 'सबै सेक्सन')}</option>
              {sections.map((item) => <option key={item} value={item}>{item}</option>)}
            </Select>
          </Field>}
          <Field label={t('Exam', 'परीक्षा')} className={sections.length ? '' : 'max-lg:col-span-2'}>
            <Select value={selectedExam?.id || ''} onChange={(event) => changeExam(event.target.value)}>
              {!exams.length && <option value="">{t('No exams yet', 'अझै परीक्षा छैन')}</option>}
              {exams.map((option) => <option key={option.id} value={option.id}>{option.name}{option.status === 'ARCHIVED' ? ` (${t('Archived', 'संग्रहित')})` : ''}</option>)}
            </Select>
          </Field>
        </div>
      </FilterFold>

      {(examsQuery.loading || selectedExam) && <FilterFold
        startOpen={!examsQuery.loading && !curriculumQuery.loading && !themeAssignmentIds.length}
        summary={[t(`${themeAssignmentIds.length} of ${themeSelections.length} themes in this result`, `नतिजामा ${themeSelections.length} मध्ये ${themeAssignmentIds.length} थिम`)]}
      >
        <h2 className="mb-3 text-base max-sm:hidden">{t('Themes in this result', 'यस नतिजामा समावेश हुने थिमहरू')}</h2>
        {examsQuery.loading || curriculumQuery.loading ? <Spinner label={t('Loading themes...', 'थिमहरू लोड हुँदैछ...')} />
          : themeSelections.length === 0 ? <EmptyState icon={FaFileAlt} title={t('No assessed themes are available', 'मूल्याङ्कनका लागि कुनै थिम छैन')} description={t('Assign themes to an exam in Manage Exams first.', 'पहिले परीक्षा व्यवस्थापनमा थिम तोक्नुहोस्।')} />
            : isPhone ? (
              <div className="grid gap-4">
                {matrixSubjects.map((subject) => {
                  const own = themeRows.flatMap((row) => row.selectionsBySubject.get(subject.id) || []);
                  if (!own.length) return null;
                  return (
                    <fieldset key={subject.id} className="m-0 min-w-0 border-0 p-0">
                      <legend className="text-sm font-semibold text-ink">{t(subject.titleEn, subject.titleNe) || t('Subject', 'विषय')}</legend>
                      {own.map(({ assignment, sourceExam, themeName }) => (
                        <label key={assignment.id} className="flex min-h-12 items-center gap-3 border-b border-line py-2 last:border-0">
                          <input type="checkbox" checked={themeAssignmentIds.includes(assignment.id)} onChange={() => toggleResultTheme(assignment.id)} />
                          <span className="min-w-0">
                            <span className="block break-words text-sm text-ink">{themeName}</span>
                            {assignment.exam !== selectedExam?.id && (
                              <span className="block text-xs text-muted">{t(`From ${sourceExam?.name || 'another exam'}`, `${sourceExam?.name || 'अर्को परीक्षा'} बाट`)}</span>
                            )}
                          </span>
                        </label>
                      ))}
                    </fieldset>
                  );
                })}
              </div>
            ) : (
              <div className="card overflow-x-auto" tabIndex={0} aria-label={t('Theme selection table', 'थिम छनोट तालिका')}>
                <table className="min-w-[760px] w-full table-fixed border-collapse text-left">
                  <thead className="bg-surface-2 text-xs text-muted">
                    <tr>
                      <th scope="col" className="w-28 border-b border-r border-line px-3 py-2 font-semibold">{t('Theme', 'थिम')}</th>
                      {matrixSubjects.map((subject) => (
                        <th key={subject.id} scope="col" className="border-b border-line px-3 py-2 font-semibold">
                          {subject.titleEn || subject.titleNe || t('Subject', 'विषय')}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {themeRows.map((row) => (
                      <tr key={row.key} className="align-top">
                        <th scope="row" className="border-b border-r border-line bg-surface-2 px-3 py-2 text-sm font-semibold text-ink">
                          {row.sequence === Number.MAX_SAFE_INTEGER ? row.themeKey : `${t('Theme', 'थिम')} ${row.sequence}`}
                        </th>
                        {matrixSubjects.map((subject) => {
                          const selections = row.selectionsBySubject.get(subject.id) || [];
                          return (
                            <td key={subject.id} className="border-b border-line p-0">
                              {selections.length === 0 ? (
                                <span className="block px-3 py-2.5 text-sm text-muted">{t('Not available', 'उपलब्ध छैन')}</span>
                              ) : selections.map(({ assignment, sourceExam, themeName }) => {
                                const checked = themeAssignmentIds.includes(assignment.id);
                                const current = assignment.exam === selectedExam?.id;
                                return (
                                  <label key={assignment.id} className="flex cursor-pointer items-start gap-2 px-3 py-3 hover:bg-surface-2">
                                    <input
                                      type="checkbox"
                                      className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--brand-primary)]"
                                      checked={checked}
                                      onChange={() => toggleResultTheme(assignment.id)}
                                      aria-label={`${checked ? 'Remove' : 'Include'} ${themeName} for ${subject.titleEn || subject.titleNe || 'subject'}`}
                                    />
                                    <span className="min-w-0">
                                      <span className="block break-words text-sm font-medium text-ink">{themeName}</span>
                                      <span className="mt-0.5 block text-xs text-muted">
                                        {current ? t('Assessed in this exam', 'यस परीक्षामा मूल्याङ्कन') : t(`Assessed in ${sourceExam?.name || 'another exam'}`, `${sourceExam?.name || 'अर्को परीक्षा'} मा मूल्याङ्कन`) }
                                      </span>
                                      <span className={`badge badge-neutral mt-2 inline-flex text-xs font-semibold ${checked ? 'bg-brand-soft text-brand' : 'bg-surface-2 text-muted'}`}>
                                        {checked ? t('Included', 'समावेश') : t('Not included', 'समावेश छैन')}
                                      </span>
                                    </span>
                                  </label>
                                );
                              })}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        {!themeAssignmentIds.length && themeSelections.length > 0 && (
          <Alert tone="warning">{t('Select at least one theme before preparing a result.', 'नतिजा तयार गर्न कम्तीमा एउटा थिम छान्नुहोस्।')}</Alert>
        )}
      </FilterFold>}

      <Alert tone="danger">{examsQuery.error || loadError}</Alert>
      <CreditHoursNotice subjects={missingCredits} t={t} />

      {examsQuery.loading || loading ? (
        <Card><Spinner label={t('Preparing report cards...', 'नतिजा पत्र तयार हुँदै...')} /></Card>
      ) : examsQuery.error || loadError ? null : !selectedExam ? (
        <Card>
          <EmptyState
            icon={FaFileAlt}
            title={t('No exam yet', 'अझै परीक्षा छैन')}
            action={isSchool && <Link href="/school/cas/exams" className="btn btn-primary">{t('Manage Exams', 'परीक्षा व्यवस्थापन')}</Link>}
          />
        </Card>
      ) : !cardsPath ? null : data?.resultAvailable === false ? (
        <Card>
          <EmptyState
            icon={FaFileAlt}
            title={t(`Results for ${grade} are not set up yet`, `${grade} को नतिजा अझै तयार छैन`)}
            description={RESULT_SHEET_UNAVAILABLE}
          />
        </Card>
      ) : students.length === 0 ? (
        <Card>
          <EmptyState
            icon={FaFileAlt}
            title={t(`No students in ${grade} for ${academicYear?.label || 'this year'}`, `${academicYear?.label || 'यो वर्ष'} मा ${grade} मा विद्यार्थी छैनन्`)}
            description={t('Add them in Students.', '“विद्यार्थी” मा थप्नुहोस्।')}
          />
        </Card>
      ) : (
        <>
          <div className="cas-results-toolbar">
            <ListTabs
              label={t('Filter by status', 'अवस्था अनुसार')}
              tabs={FILTERS.map(({ key, en, ne }) => ({ key, label: t(en, ne), count: counts[key] }))}
              active={filter}
              onChange={(key) => { setFilter(key); setSelected(new Set()); }}
              className="max-sm:w-full"
            />
            <label className="cas-results-search">
              <FaSearch aria-hidden="true" />
              <input
                type="search"
                value={search}
                placeholder={t('Search by name or roll', 'नाम वा रोलले खोज्नुहोस्')}
                onChange={(event) => { setSearch(event.target.value); setSelected(new Set()); }}
              />
            </label>
          </div>

          <div className="cas-results-bar">
            <label className="flex items-center gap-2 text-sm font-semibold text-ink">
              <input
                type="checkbox"
                className="h-4 w-4 accent-[var(--brand-primary)]"
                disabled={visibleCards.length === 0}
                checked={visibleCards.length > 0 && chosen.length === visibleCards.length}
                onChange={(event) =>
                  setSelected(event.target.checked ? new Set(visibleCards.map((s) => s.id)) : new Set())
                }
              />
              {chosen.length
                ? t(`${chosen.length} selected`, `${chosen.length} छानिएका`)
                : t('Select all', 'सबै छान्नुहोस्')}
            </label>
            <div className="ml-auto flex gap-2 max-sm:w-full max-sm:[&>.btn]:flex-1">
              <Button variant="secondary" disabled={scope.length === 0} onClick={() => openPrint(scope, false)}>
                <FaPrint className="text-xs" /> {t(`Print ${scopeLabel}`, `${scopeLabel} प्रिन्ट`)}
              </Button>
              <Button variant="secondary" disabled={scope.length === 0 || Boolean(downloading)} onClick={() => openPrint(scope, true, 'scope')}>
                <FaDownload className="text-xs" />
                {downloading === 'scope'
                  ? t('Preparing PDF...', 'PDF तयार हुँदैछ...')
                  : t(`Download ${scopeLabel}`, `${scopeLabel} डाउनलोड`)}
              </Button>
            </div>
          </div>

          {visible.length === 0 ? (
            <Card>
              <p className="py-4 text-center text-sm text-muted">
                {t('No student matches this search.', 'यो खोजसँग मिल्ने विद्यार्थी छैनन्।')}
              </p>
            </Card>
          ) : (
            <div className="grid gap-2">
              {visible.map((student) => (
                <StudentCard
                  key={student.id}
                  student={student}
                  lang={lang}
                  t={t}
                  selected={selected.has(student.id)}
                  onSelect={() => toggle(selected, setSelected, student.id)}
                  showWorking={workings.has(student.id)}
                  onToggleWorking={() => toggle(workings, setWorkings, student.id)}
                  showCard={previews.has(student.id)}
                  onToggleCard={() => toggle(previews, setPreviews, student.id)}
                  downloading={downloading === student.id}
                  downloadBusy={Boolean(downloading)}
                  onPrint={(download) => openPrint([student], download, student.id)}
                  format={format}
                  isPhone={isPhone}
                />
              ))}
            </div>
          )}
        </>
      )}

    </>
  );
}

/** One student: who they are and where their result stands, above their card. */
function StudentCard({ student, lang, t, selected, onSelect, showWorking, onToggleWorking, showCard, onToggleCard, downloading, downloadBusy, onPrint, format, isPhone }) {
  const { report } = student;
  return (
    <section className={`cas-result-card ${selected ? 'is-selected' : ''}`} aria-label={student.name}>
      <header className="cas-result-card-head">
        {report ? (
          <input
            type="checkbox"
            className="h-4 w-4 shrink-0 accent-[var(--brand-primary)]"
            aria-label={`Select ${student.name}`}
            checked={selected}
            onChange={onSelect}
          />
        ) : <span className="w-4 shrink-0" />}
        <span className="cas-result-avatar" aria-hidden="true">{initials(student.name)}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-ink">{student.name}</p>
          <p className="text-xs text-muted">
            {t('Roll', 'रोल')} {student.rollNumber || '-'}
            {report?.snapshot?.gpa != null && <>&nbsp;· GPA {gpaText(report.snapshot.gpa)}</>}
          </p>
        </div>
        <ResultStatus student={student} t={t} />
        {report && isPhone && (
          <div className="flex w-full gap-2">
            <button type="button" aria-expanded={showCard} onClick={onToggleCard} className="btn btn-secondary flex-1"><FaEye aria-hidden /> {showCard ? t('Hide the card', 'नतिजा पत्र बन्द') : t('Report card', 'नतिजा पत्र')}</button>
            <OptionsMenu
              label={t(`More for ${student.name}`, `${student.name}: थप`)}
              title={student.name}
              closeLabel={t('Close', 'बन्द गर्नुहोस्')}
              options={[
                { label: showWorking ? t('Hide the calculation', 'हिसाब बन्द') : t('Calculation', 'हिसाब'), icon: FaCalculator, onSelect: onToggleWorking },
                { label: t('Print', 'प्रिन्ट'), icon: FaPrint, onSelect: () => onPrint(false) },
                { label: t('Download', 'डाउनलोड'), icon: FaDownload, onSelect: () => onPrint(true), disabled: downloadBusy },
              ]}
              className="btn-icon btn-secondary"
            />
          </div>
        )}
        {report && !isPhone && (
          <div className="cas-result-actions">
            <button type="button" aria-pressed={showCard} aria-expanded={showCard} onClick={onToggleCard} title={t('Show the report card', 'नतिजा पत्र हेर्नुहोस्')}>
              <FaEye aria-hidden="true" /><span>{t('Report card', 'नतिजा पत्र')}</span>
            </button>
            <button type="button" aria-pressed={showWorking} onClick={onToggleWorking} title={t('Show the calculation', 'हिसाब हेर्नुहोस्')}>
              <FaCalculator aria-hidden="true" /><span>{t('Calculation', 'हिसाब')}</span>
            </button>
            <button type="button" onClick={() => onPrint(false)} title={t('Print this card', 'यो नतिजा पत्र प्रिन्ट')}>
              <FaPrint aria-hidden="true" /><span>{t('Print', 'प्रिन्ट')}</span>
            </button>
            <button type="button" disabled={downloadBusy} onClick={() => onPrint(true)} title={t('Download this card as PDF', 'PDF डाउनलोड')}>
              <FaDownload aria-hidden="true" /><span>{downloading ? t('Preparing...', 'तयार हुँदैछ...') : t('Download', 'डाउनलोड')}</span>
            </button>
          </div>
        )}
      </header>

      {report ? (
        <>
          {showWorking && (
            <div className="border-b border-line bg-surface p-3 sm:p-4">
              <StudentBreakdown snapshot={report.snapshot} t={t} isPhone={isPhone} />
            </div>
          )}
          {showCard && (
            <div className="cas-result-card-sheet">
              {/* The chosen format, published or not: both layouts read the
                  same snapshot, so this never changes the stored result. */}
              <A4Viewport><ReportCard report={report} lang={lang} format={format} /></A4Viewport>
            </div>
          )}
        </>
      ) : (
        <p className="px-4 py-3 text-sm text-muted">
          {t(
            'Nothing has been assessed for this student yet, so there is no report card.',
            'यो विद्यार्थीको अझै मूल्याङ्कन भएको छैन, त्यसैले नतिजा पत्र छैन।',
          )}
        </p>
      )}
    </section>
  );
}

/** The whole worked calculation for one student: each subject, then the GPA. */
export function StudentBreakdown({ snapshot, t, isPhone = false }) {
  const subjects = snapshot.subjects || [];
  if (isPhone) return <PhoneCalculation snapshot={snapshot} t={t} />;
  return (
    <div className="grid gap-4">
      {subjects.map((subject, index) => (
        <section key={subject.subjectCode || index}>
          <h3 className="mb-2 font-semibold text-ink">
            {index + 1}. {t(subject.titleEn, subject.titleNe)}
          </h3>
          {(subject.themes || []).length === 0 ? (
            <p className="text-sm text-muted">
              {t('No theme of this subject is assigned to this result.', 'यस नतिजाका लागि यस विषयको कुनै थिम तोकिएको छैन।')}
            </p>
          ) : subject.notAttempted ? (
            <p className="text-sm text-muted">{t("Didn't attempt: NG", 'परीक्षा नदिएको: NG')}</p>
          ) : (
            <ThemeCalculationTable sheet={sheetOf(subject)} t={t} />
          )}
        </section>
      ))}
      <section>
        <h3 className="mb-2 font-semibold text-ink">
          {subjects.length + 1}. {t('Final result', 'अन्तिम नतिजा')}
        </h3>
        <FinalSummaryTable result={snapshot} t={t} />
      </section>
    </div>
  );
}

/** A report subject carries the sheet's fields under report names. */
function sheetOf(subject) {
  return {
    themes: subject.themes,
    assessments: subject.assessedCount,
    fullMarks: subject.fullMarks,
    obtained: subject.obtained,
    percent: subject.achievement,
    grade: subject.grade,
    gradePoint: subject.gradePoint,
  };
}

function ResultStatus({ student, t }) {
  const { status } = student;
  const [tone, label] = status === 'PUBLISHED'
    ? ['published', t('Published', 'प्रकाशित')]
    : status === 'NOT_ASSESSED'
      ? ['empty', t('Not assessed', 'मूल्याङ्कन भएन')]
      : ['draft', student.fullyAssessed
        ? t('Not published', 'अप्रकाशित')
        : t(`Not published\u00a0· ${student.coverage}% assessed`, `अप्रकाशित\u00a0· ${student.coverage}% मूल्याङ्कन`)];
  return <span className={`cas-result-status is-${tone}`}>{label}</span>;
}

function initials(name) {
  return String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
}
