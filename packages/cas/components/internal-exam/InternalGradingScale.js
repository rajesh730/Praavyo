'use client';

import { INTERNAL_GRADE_SCALE, gradeScaleForMarks } from '@pravyo/core/internalExamResult';
import { Card } from '../ui/Kit.js';

const SCORE_SCALE_MARKS = 50;

/**
 * Internal Exam grading, read-only: each grade with its percentage, and what
 * that is out of 50. A mark is always graded by its percentage.
 */
export default function InternalGradingScale({ t }) {
  const scores = gradeScaleForMarks(SCORE_SCALE_MARKS);
  const head = 'py-2 pl-0 pr-2 text-left align-bottom text-xs font-semibold text-muted last:pr-0 last:text-right';
  const cell = 'whitespace-nowrap py-2.5 pl-0 pr-2 align-top tabular-nums last:pr-0 last:text-right';
  // Its own words only: what to do about an NG is not part of the scale.
  const short = (text) => text.replace(/\s*\(.*\)$/, '');
  const below = (text) => t(text, text.replace(/^Below (.+)$/, '$1 भन्दा कम'));

  return (
    <Card
      title={t('Grading scale', 'ग्रेडिङ स्केल')}
      description={t('NG (Not Graded) has no grade point: the GPA shows "-" until every subject has a grade.', 'NG (अवर्गीकृत) को ग्रेड पोइन्ट हुँदैन: सबै विषयको ग्रेड नआएसम्म GPA मा "-" देखिन्छ।')}
    >
      <table className="w-full max-w-2xl text-sm">
        <thead>
          <tr>
            <th className={head}>{t('Grade', 'ग्रेड')}</th>
            <th className={head}>{t('Percentage', 'प्रतिशत')}</th>
            <th className={head}>{t(`Out of ${SCORE_SCALE_MARKS}`, `${SCORE_SCALE_MARKS} मध्ये`)}</th>
            <th className={`${head} max-sm:whitespace-normal`}>{t('Grade point', 'ग्रेड पोइन्ट')}</th>
          </tr>
        </thead>
        <tbody>
          {INTERNAL_GRADE_SCALE.map((band, index) => (
            <tr key={band.grade} className="border-t border-line">
              <td className="py-2.5 pl-0 pr-2 align-top">
                <span className="block font-semibold text-ink">{band.grade}</span>
                <span className="block text-xs text-muted">{short(t(scores[index].description, scores[index].descriptionNe))}</span>
              </td>
              <td className={cell}>{below(band.range)}</td>
              <td className={cell}>{below(scores[index].score)}</td>
              <td className={`${cell} font-semibold text-ink`}>{band.point}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
