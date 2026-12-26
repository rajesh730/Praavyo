'use client';

import { useRememberedState } from '@pravyo/ui/rememberedState';
import { formatDate } from '@pravyo/core/nepaliDate';
import useIsPhone from '@pravyo/ui/useIsPhone';
import { LineChart as FaChartLine, BookOpen as FaBookOpen, ChevronDown } from 'lucide-react';
import { useCas } from '../layout/CasLayout.js';
import { useCasQuery } from '../../lib/client/useCas.js';
import {
  PageHeader, Card, Field, Select, Alert, Spinner, EmptyState,
  Badge, TableWrap, Th, Td, LevelChip, LevelLegend,
} from '../ui/Kit.js';
import FilterFold from '../ui/FilterFold.js';
import { bookEntries } from '../book/BookTableParts.js';
import { ThemeCalculationTable, formatPercent } from '../result/ResultTables.js';
import { subjectResultSheet, RESULT_SHEET_UNAVAILABLE } from '../../lib/assessment/casResultSheet.js';
import { sectionsForGrade } from '../../lib/assessment/casSections.js';

/** The API's theme rows, turned into the step-wise sheet the PDF prints. */
function progressSheet(progress) {
  return subjectResultSheet({
    creditHours: progress.subject.creditHours ?? null,
    countsInGpa: progress.subject.countsInGpa,
    themes: progress.themes.map((theme) => ({
      ...theme,
      levels: theme.rows.map((row) => row.acceptedLevel),
    })),
  });
}

export default function StudentProgressPage() {
  // `api` is the school's or the teacher's API, whichever area this is shown in.
  const { school, academicYear, t, lang, api, actor } = useCas();
  const dateWords = (value) => (value ? formatDate(value, actor?.calendar, { lang }) : '');
  const isPhone = useIsPhone();
  // Filters are remembered until the page is refreshed.
  const [chosenGrade, setGrade] = useRememberedState('cas-progress:grade', '');
  const [subjectId, setSubject] = useRememberedState('cas-progress:subject', '');
  const [studentId, setStudent] = useRememberedState('cas-progress:student', '');
  const [chosenSection, setSection] = useRememberedState('cas-progress:section', '');

  // Grades, subjects and students this person may see: everything for the
  // school, only their own grades and subjects for a teacher.
  const options = useCasQuery(
    academicYear?.id
      ? `${api.cas('/progress/options')}?${new URLSearchParams({
          academicYear: academicYear.id,
          ...(chosenGrade ? { grade: chosenGrade } : {}),
          ...(chosenSection ? { section: chosenSection } : {}),
        })}`
      : null,
  );
  const grades = options.data?.grades || [];
  const grade = options.data?.grade || '';
  const sections = sectionsForGrade(school?.gradeSections, grade);
  const section = sections.includes(chosenSection) ? chosenSection : '';
  const subjects = options.data?.subjects || [];
  const roster = options.data?.students || [];
  const subject = subjects.some((item) => item.id === subjectId)
    ? subjectId
    : subjects[0]?.id || '';
  const student = roster.some((item) => item.id === studentId)
    ? studentId
    : roster[0]?.id || '';
  const progressPath =
    academicYear?.id && grade && subject && student
      ? `${api.cas('/progress')}?${new URLSearchParams({
          academicYear: academicYear.id,
          grade,
          subject,
          student,
        })}`
      : null;
  const progress = useCasQuery(progressPath);

  const loading = options.loading || progress.loading;
  // Grades 6-10 have no agreed result rule yet, so no sheet is computed.
  const resultAvailable = progress.data?.resultAvailable !== false;
  const sheet = progress.data && resultAvailable ? progressSheet(progress.data) : null;
  const error = options.error || progress.error;

  function resetGrade(value) {
    setGrade(value);
    setSubject('');
    setStudent('');
    setSection('');
  }

  return (
    <>
      <PageHeader
        title={t('Student Progress', 'Student Progress')}
      />

      <FilterFold
        startOpen={!student || !subject}
        summary={[
          roster.find((item) => item.id === student)?.name,
          grade,
          subjects.filter((item) => item.id === subject).map((item) => t(item.titleEn, item.titleNe))[0],
        ]}
      >
        <div className="grid min-w-0 grid-cols-2 gap-x-3 sm:auto-cols-fr sm:grid-flow-col sm:grid-cols-none sm:gap-x-4">
          <Field label={t('Grade', 'Grade')}>
            <Select value={grade} onChange={(event) => resetGrade(event.target.value)}>
              {grades.length === 0 && <option value="">{t('No grades to show', 'कक्षा छैन')}</option>}
              {grades.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </Select>
          </Field>

          {sections.length > 0 && (
            <Field label={t('Section', 'सेक्सन')}>
              <Select value={section} onChange={(event) => { setSection(event.target.value); setStudent(''); }}>
                <option value="">{t('All sections', 'सबै सेक्सन')}</option>
                {sections.map((item) => <option key={item} value={item}>{item}</option>)}
              </Select>
            </Field>
          )}

          <Field label={t('Subject', 'Subject')}>
            <Select
              value={subject}
              disabled={!subjects.length || options.loading}
              onChange={(event) => setSubject(event.target.value)}
            >
              {!subjects.length && <option value="">{t('No subjects yet', 'विषय छैन')}</option>}
              {subjects.map((item) => (
                <option key={item.id} value={item.id}>
                  {t(item.titleEn, item.titleNe)}
                </option>
              ))}
            </Select>
          </Field>

          <Field label={t('Student', 'Student')} className={sections.length ? '' : 'max-sm:col-span-2'}>
            <Select
              value={student}
              disabled={!roster.length || options.loading}
              onChange={(event) => setStudent(event.target.value)}
            >
              {!roster.length && <option value="">{t('No students yet', 'विद्यार्थी छैनन्')}</option>}
              {roster.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.rollNumber ? `${item.rollNumber} - ` : ''}{item.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </FilterFold>

      {error && <Alert tone="danger">{error}</Alert>}
      {loading && <Spinner label={t('Loading student progress...', 'Loading student progress...')} />}

      {!loading && !error && !progress.data && (
        <Card>
          <EmptyState
            icon={FaChartLine}
            title={!grade ? t('No grades to show', 'कक्षा छैन')
              : !roster.length ? t('No students in this grade this year', 'यस वर्ष यस कक्षामा विद्यार्थी छैनन्')
                : t('No curriculum for this grade', 'यस कक्षाको पाठ्यक्रम छैन')}
          />
        </Card>
      )}

      {!loading && !error && progress.data && (
        <>
          {progress.data.publishedOnly && (
            <Alert tone="info">
              {t(
                'Published results only.',
                'प्रकाशित नतिजा मात्र।',
              )}
            </Alert>
          )}
          {progress.data.locked && (
            <Alert tone="warning">
              {t(
                'Marks are locked because a result is published.',
                'नतिजा प्रकाशित भएकाले अङ्क बन्द छन्।',
              )}
            </Alert>
          )}

          <Card
            title={progress.data.student.name}
            description={[
              progress.data.grade,
              progress.data.student.rollNumber ? t(`Roll ${progress.data.student.rollNumber}`, `रोल ${progress.data.student.rollNumber}`) : '',
              t(progress.data.subject.titleEn, progress.data.subject.titleNe),
              progress.data.year.label,
            ].filter(Boolean).join('\u00a0· ')}
          >
            <SubjectResult sheet={sheet} totals={progress.data.totals} t={t} />
          </Card>

          {!resultAvailable && <Alert tone="info">{RESULT_SHEET_UNAVAILABLE}</Alert>}

          {/* The working, written out. Too wide to read on a phone, where the
              rows below already give each theme's marks and grade. */}
          {!isPhone && resultAvailable && progress.data.themes.length > 0 && (
            <Card title={t('Theme-wise result', 'थिमअनुसार नतिजा')}>
              <ThemeCalculationTable sheet={sheet} t={t} />
            </Card>
          )}

          {progress.data.themes.length === 0 ? (
            <Card>
              <EmptyState
                icon={FaBookOpen}
                title={t('No themes in this year’s exams yet', 'यस वर्षका परीक्षामा थिम छैन')}
                description={api.audience === 'teacher'
                  ? t('Your school adds them to the exam.', 'विद्यालयले परीक्षामा थिम थप्छ।')
                  : t('Add them in Exams, under Themes and teachers.', '“परीक्षा” मा गई “थिम र शिक्षक” बाट थप्नुहोस्।')}
              />
            </Card>
          ) : (
            <>
              <div className="card divide-y divide-line">
                {progress.data.themes.map((theme, index) => (
                  <ThemeProgress key={theme.key} theme={theme} result={sheet?.themes[index]} isPhone={isPhone} dateWords={dateWords} t={t} />
                ))}
              </div>
              <div className="mt-3">
                <LevelLegend lang={lang} />
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}

/** The subject's result in one look: percentage and grade first. */
function SubjectResult({ sheet, totals, t }) {
  const assessed = t(
    `${totals.assessedCount} of ${totals.outcomeCount} outcomes assessed`,
    `${totals.outcomeCount} मध्ये ${totals.assessedCount} उपलब्धि मूल्याङ्कन`,
  );
  if (!sheet || sheet.percent == null) {
    return <p className="text-sm text-muted">{!sheet && totals.obtained ? `${t(`${totals.obtained} marks`, `अङ्क ${totals.obtained}`)}\u00a0· ${assessed}` : assessed}</p>;
  }
  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <p className="flex items-baseline gap-2.5 text-2xl font-bold tabular-nums text-ink">
        {formatPercent(sheet.percent)} <span className="text-brand">{sheet.grade}</span>
      </p>
      <p className="text-sm text-muted">
        {[
          sheet.gradePoint != null && t(`Grade point ${sheet.gradePoint.toFixed(1)}`, `ग्रेड पोइन्ट ${sheet.gradePoint.toFixed(1)}`),
          t(`${sheet.obtained}/${sheet.fullMarks} marks`, `अङ्क ${sheet.obtained}/${sheet.fullMarks}`),
          assessed,
        ].filter(Boolean).join('\u00a0· ')}
      </p>
    </div>
  );
}

/** One theme: its result in one row, its outcomes once it is opened. */
function ThemeProgress({ theme, result, isPhone, dateWords, t }) {
  const facts = [
    // Said only while something is still missing.
    theme.assessedCount < theme.outcomeCount && t(`${theme.assessedCount} of ${theme.outcomeCount} outcomes`, `${theme.outcomeCount} मध्ये ${theme.assessedCount} उपलब्धि`),
    result?.assessments > 0 && t(`${result.obtained}/${result.fullMarks} marks`, `अङ्क ${result.obtained}/${result.fullMarks}`),
  ].filter(Boolean).join('\u00a0· ');
  return (
    <details className="group">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">
            {theme.sequence ? `${theme.sequence}. ` : ''}{t(theme.titleEn || theme.titleNe, theme.titleNe || theme.titleEn)}
          </span>
          <span className="mt-0.5 block text-sm text-muted">{facts}</span>
          {theme.pendingReassessment > 0 && (
            <span className="mt-0.5 block text-sm font-medium text-warning">
              {t(`${theme.pendingReassessment} need extra support`, `${theme.pendingReassessment} मा थप सहयोग चाहिन्छ`)}
            </span>
          )}
        </span>
        {result?.percent != null && (
          <span className="shrink-0 text-right text-sm font-semibold tabular-nums text-ink">
            {formatPercent(result.percent)} <span className="text-brand">{result.grade}</span>
          </span>
        )}
        <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-muted transition-transform group-open:rotate-180" />
      </summary>
      {isPhone
        ? <OutcomeLines rows={theme.rows} dateWords={dateWords} t={t} />
        : <div className="px-4 pb-4"><OutcomeTable rows={theme.rows} dateWords={dateWords} t={t} /></div>}
    </details>
  );
}

const outcomeTitle = (row, t) => t(row.titleEn || row.titleNe, row.titleNe || row.titleEn) || row.code;

/** What was assessed, in the language it is written in: many subjects have it only in Nepali. */
const assessmentAreas = (row, t) =>
  bookEntries(row.assessmentAspect, row.assessmentAspectNe).map((entry) => t(entry.en || entry.ne, entry.ne || entry.en)).join(', ');

/** The outcomes on a phone: one line each, with the level that counts. */
function OutcomeLines({ rows, dateWords, t }) {
  return (
    <ul className="m-0 list-none divide-y divide-line border-t border-line bg-surface-2 p-0">
      {rows.map((row) => (
        <li key={row.outcome} className="flex items-start gap-3 px-4 py-3">
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-ink">{row.serial}. {outcomeTitle(row, t)}</span>
            <OutcomeNote row={row} dateWords={dateWords} t={t} />
          </span>
          {row.acceptedLevel != null && <LevelChip level={row.acceptedLevel} size="cas-level-sm" />}
        </li>
      ))}
    </ul>
  );
}

function OutcomeNote({ row, dateWords, t }) {
  if (row.acceptedLevel == null) return <span className="mt-0.5 block text-xs text-muted">{t('Not assessed', 'मूल्याङ्कन भएको छैन')}</span>;
  const date = dateWords(row.remedialDate || row.regularDate);
  const support = row.remedialLevel != null
    ? t(`Extra support: ${row.regularLevel ?? '-'}, then ${row.remedialLevel}`, `थप सहयोग: पहिले ${row.regularLevel ?? '-'}, पछि ${row.remedialLevel}`)
    : '';
  const note = [support, date].filter(Boolean).join('\u00a0· ');
  return (
    <>
      {note && <span className="mt-0.5 block text-xs text-muted">{note}</span>}
      {row.needsReassessment && <span className="mt-0.5 block text-xs font-medium text-warning">{t('Needs extra support', 'थप सहयोग चाहिन्छ')}</span>}
    </>
  );
}

/** The same outcomes on a computer, with both attempts beside each other. */
function OutcomeTable({ rows, dateWords, t }) {
  return (
    <TableWrap minWidth="58rem">
      <thead>
        <tr>
          <Th>{t('S/N', 'S/N')}</Th>
          <Th>{t('Learning outcome', 'Learning outcome')}</Th>
          <Th>{t('Regular', 'Regular')}</Th>
          <Th>{t('Extra support', 'Extra support')}</Th>
          <Th>{t('Accepted', 'Accepted')}</Th>
          <Th>{t('Status', 'Status')}</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.outcome}>
            <Td className="text-muted">{row.serial}</Td>
            <Td>
              <span className="font-semibold text-ink">{outcomeTitle(row, t)}</span>
              {assessmentAreas(row, t) && (
                <span className="mt-0.5 block text-xs text-muted">{assessmentAreas(row, t)}</span>
              )}
            </Td>
            <Td><AttemptCell level={row.regularLevel} date={dateWords(row.regularDate)} /></Td>
            <Td><AttemptCell level={row.remedialLevel} date={dateWords(row.remedialDate)} /></Td>
            <Td><LevelChip level={row.acceptedLevel} size="cas-level-sm" /></Td>
            <Td><ProgressStatus row={row} t={t} /></Td>
          </tr>
        ))}
      </tbody>
    </TableWrap>
  );
}

function AttemptCell({ level, date }) {
  if (!level && !date) {
    return <span className="text-muted">-</span>;
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <LevelChip level={level} size="cas-level-sm" />
      <span className="text-xs text-muted">{date || '-'}</span>
    </span>
  );
}

function ProgressStatus({ row, t }) {
  if (row.acceptedLevel == null) return <Badge>{t('Not assessed', 'मूल्याङ्कन भएको छैन')}</Badge>;
  if (row.needsReassessment) return <Badge tone="warning">{t('Needs support', 'सहयोग चाहिन्छ')}</Badge>;
  return <Badge tone="success">{t('Achieved', 'हासिल')}</Badge>;
}
