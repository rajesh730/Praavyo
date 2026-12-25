'use client';

import { formatPercent, formatPoint, titleOf } from './ResultTables.js';

/**
 * How a result was worked out, on a phone: one line for each theme, one for
 * the subject, then the GPA as one sum. The tables of the computer view need
 * about four phone screens for every subject.
 */
export default function PhoneCalculation({ snapshot, t }) {
  const subjects = snapshot.subjects || [];
  const hasGpa = snapshot.gpa !== null && snapshot.gpa !== undefined;
  return (
    <div className="divide-y divide-line">
      {subjects.map((subject, index) => (
        <section key={subject.subjectCode || index} className="grid gap-1 py-3 first:pt-0">
          <Line as="h3" strong name={titleOf(subject, t)} value={[subject.grade || '-', subject.gradePoint != null && formatPoint(subject.gradePoint)].filter(Boolean).join('\u00a0· ')} />
          <SubjectLines subject={subject} t={t} />
        </section>
      ))}
      <section className="grid gap-1 pt-3">
        <Line as="h3" strong name="GPA" value={hasGpa ? snapshot.gpa.toFixed(2) : '-'} />
        {subjects.map((subject, index) => (
          <Line key={subject.subjectCode || index} name={titleOf(subject, t)} value={weightOf(subject, t)} />
        ))}
        {hasGpa && <Line dark name={t('Total', 'जम्मा')} value={`${formatPoint(snapshot.totalWeightedGradePoints)} ÷ ${snapshot.totalCreditHours} = ${snapshot.gpa.toFixed(2)}`} />}
      </section>
    </div>
  );
}

function SubjectLines({ subject, t }) {
  const themes = subject.themes || [];
  if (!themes.length) return <p className="text-sm text-muted">{t('No theme in this result', 'यस नतिजामा थिम छैन')}</p>;
  if (subject.notAttempted) return <p className="text-sm text-muted">{t("Didn't attempt", 'परीक्षा नदिएको')}</p>;
  // With one theme, its line already is the subject's sum.
  const single = themes.length === 1;
  const sum = `${subject.obtained} / ${subject.fullMarks} = ${formatPercent(subject.achievement)}`;
  return (
    <>
      {themes.map((theme, index) => (
        <Line
          key={theme.key || index}
          name={titleOf(theme, t)}
          value={!theme.assessments ? t('Not assessed yet', 'अझै मूल्याङ्कन भएको छैन') : single ? sum : `${theme.obtained} / ${theme.fullMarks}\u00a0· ${theme.grade || '-'}`}
        />
      ))}
      {!single && <Line dark name={t('Total', 'जम्मा')} value={sum} />}
    </>
  );
}

function weightOf(subject, t) {
  if (subject.countsInGpa === false) return t('Not counted', 'गनिँदैन');
  if (subject.gradePoint == null) return subject.grade || '-';
  if (subject.creditHours == null) return t('No credit hours', 'क्रेडिट घण्टा छैन');
  return `${formatPoint(subject.gradePoint)} × ${subject.creditHours} = ${formatPoint(subject.weightedGradePoint)}`;
}

function Line({ as: Tag = 'p', name, value, strong, dark }) {
  return (
    <Tag className={`flex items-baseline justify-between gap-3 text-sm ${strong ? 'font-semibold text-ink' : dark ? 'text-ink' : 'text-muted'}`}>
      <span className="min-w-0 break-words">{name}</span>
      <span className="shrink-0 tabular-nums">{value}</span>
    </Tag>
  );
}
