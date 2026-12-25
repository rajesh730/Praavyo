'use client';

import { TableWrap, Th, Td, Badge } from '../ui/Kit.js';

/**
 * The step-wise result, laid out as the school's worked example
 * (Pravyo_CAS_…_Grade3_Demo_Result.pdf) prints it: a theme table per subject
 * with the sum and the division written out, then the final summary that
 * turns subject grade points into a GPA.
 *
 * Render only. Every figure arrives computed by lib/casResultSheet.js, so
 * Student Progress and Student Result cannot disagree about a number.
 */

export function formatPercent(value) {
  return value === null || value === undefined ? '-' : `${value.toFixed(2)}%`;
}

export function formatPoint(value, digits = 1) {
  return value === null || value === undefined ? '-' : value.toFixed(digits);
}

/** "Mero Sirjana" in English, the Nepali title when that is all there is. */
export function titleOf(item, t) {
  return t(item.titleEn || item.titleNe, item.titleNe || item.titleEn) || '-';
}

/** Sections 1-4 of the example: one row per theme, then the subject line. */
export function ThemeCalculationTable({ sheet, t }) {
  return (
    <>
      <TableWrap minWidth="56rem">
        <thead>
          <tr>
            <Th>{t('Theme', 'थिम')}</Th>
            <Th className="text-center">{t('No. of assessments', 'मूल्याङ्कन सङ्ख्या')}</Th>
            <Th className="text-center">{t('Full marks', 'पूर्णाङ्क')}</Th>
            <Th>{t('Obtained marks', 'प्राप्ताङ्क')}</Th>
            <Th>{t('Percentage', 'प्रतिशत')}</Th>
            <Th className="text-center">{t('Grade', 'ग्रेड')}</Th>
          </tr>
        </thead>
        <tbody>
          {sheet.themes.map((theme, index) => (
            <tr key={theme.key || index}>
              <Td label={t('Theme', 'थिम')} className="font-semibold text-ink">
                {titleOf(theme, t)}
              </Td>
              <Td label={t('No. of assessments', 'मूल्याङ्कन सङ्ख्या')} className="sm:text-center">
                {theme.assessments}
                {theme.assessments < theme.outcomeCount && (
                  <span className="block text-2xs text-muted">
                    {t(`of ${theme.outcomeCount}`, `${theme.outcomeCount} मध्ये`)}
                  </span>
                )}
              </Td>
              <Td label={t('Full marks', 'पूर्णाङ्क')} className="sm:text-center">
                {theme.assessments ? theme.fullMarks : '-'}
              </Td>
              <Td label={t('Obtained marks', 'प्राप्ताङ्क')} className="break-all tabular-nums">
                {theme.assessments
                  ? `${theme.scores.join('+')} = ${theme.obtained}`
                  : <span className="text-muted">{t('Not assessed yet', 'अझै मूल्याङ्कन भएको छैन')}</span>}
              </Td>
              <Td label={t('Percentage', 'प्रतिशत')} className="whitespace-nowrap tabular-nums">
                {theme.assessments
                  ? `${theme.obtained} / (${theme.assessments}x4) x 100 = ${formatPercent(theme.percent)}`
                  : '-'}
              </Td>
              <Td label={t('Grade', 'ग्रेड')} className="font-semibold sm:text-center">
                {theme.grade || '-'}
              </Td>
            </tr>
          ))}
        </tbody>
      </TableWrap>
      <div className="card mt-3 flex flex-wrap justify-between gap-x-6 gap-y-2 px-4 py-3 text-sm text-ink">
        <span className="tabular-nums">
          {t('Subject percentage', 'विषयको प्रतिशत')}:{' '}
          <strong>
            {sheet.assessments
              ? `${sheet.obtained} / ${sheet.fullMarks} x 100 = ${formatPercent(sheet.percent)}`
              : '-'}
          </strong>
        </span>
        <span>
          {t('Final grade', 'अन्तिम ग्रेड')}: <strong>{sheet.grade || '-'}</strong>
          <span className="ml-4">
            {t('Grade point', 'ग्रेड पोइन्ट')}: <strong>{formatPoint(sheet.gradePoint)}</strong>
          </span>
        </span>
      </div>
    </>
  );
}

/** Section 5 of the example: subject grade points weighted into the GPA. */
export function FinalSummaryTable({ result, t }) {
  const subjects = result.subjects || [];
  return (
    <>
      <TableWrap minWidth="44rem">
        <thead>
          <tr>
            <Th>{t('Subject', 'विषय')}</Th>
            <Th className="text-center">{t('Percentage', 'प्रतिशत')}</Th>
            <Th className="text-center">{t('Grade', 'ग्रेड')}</Th>
            <Th className="text-center">{t('Grade point', 'ग्रेड पोइन्ट')}</Th>
            <Th className="text-center">{t('Credit hours', 'क्रेडिट घण्टा')}</Th>
            <Th className="text-center">{t('Grade point × credit hours', 'ग्रेड पोइन्ट × क्रेडिट घण्टा')}</Th>
          </tr>
        </thead>
        <tbody>
          {subjects.map((subject, index) => (
            <tr key={subject.subjectCode || index}>
              <Td label={t('Subject', 'विषय')} className="font-semibold text-ink">
                {titleOf(subject, t)}
              </Td>
              <Td label={t('Percentage', 'प्रतिशत')} className="tabular-nums sm:text-center">
                {subject.notAttempted
                  ? <span className="text-muted">{t("Didn't attempt", 'परीक्षा नदिएको')}</span>
                  : subject.achievement === null
                  ? <span className="text-muted">{t('Not assessed', 'मूल्याङ्कन भएन')}</span>
                  : formatPercent(subject.achievement)}
              </Td>
              <Td label={t('Grade', 'ग्रेड')} className="font-semibold sm:text-center">
                {subject.grade || '-'}
              </Td>
              <Td label={t('Grade point', 'ग्रेड पोइन्ट')} className="tabular-nums sm:text-center">
                {formatPoint(subject.gradePoint)}
              </Td>
              <Td label={t('Credit hours', 'क्रेडिट घण्टा')} className="tabular-nums sm:text-center">
                {subject.countsInGpa === false
                  ? <span className="text-muted">{t('Not counted', 'गनिँदैन')}</span>
                  : subject.creditHours ?? <Badge tone="warning">{t('Not set', 'राखिएको छैन')}</Badge>}
              </Td>
              <Td label={t('Grade point × credit hours', 'ग्रेड पोइन्ट × क्रेडिट घण्टा')} className="tabular-nums sm:text-center">
                {formatPoint(subject.weightedGradePoint)}
              </Td>
            </tr>
          ))}
          <tr className="font-semibold">
            <Td label={t('Total', 'जम्मा')} className="text-ink">{t('Total', 'जम्मा')}</Td>
            <Td className="hidden sm:table-cell" />
            <Td className="hidden sm:table-cell" />
            <Td className="hidden sm:table-cell" />
            <Td label={t('Credit hours', 'क्रेडिट घण्टा')} className="tabular-nums sm:text-center">
              {result.totalCreditHours || '-'}
            </Td>
            <Td label={t('Grade point × credit hours', 'ग्रेड पोइन्ट × क्रेडिट घण्टा')} className="tabular-nums sm:text-center">
              {result.totalCreditHours ? formatPoint(result.totalWeightedGradePoints) : '-'}
            </Td>
          </tr>
        </tbody>
      </TableWrap>

      <div className="card mt-3 bg-brand-soft px-4 py-3">
        <p className="text-xs font-semibold text-muted">GPA</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">
          {result.gpa === null
            ? '-'
            : `${formatPoint(result.totalWeightedGradePoints)} / ${result.totalCreditHours} = ${result.gpa.toFixed(2)}`}
        </p>
      </div>
    </>
  );
}
