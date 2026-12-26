'use client';

import useIsPhone from '@pravyo/ui/useIsPhone';
import { useCas } from '../layout/CasLayout.js';
import { changeScore, mayReassess, scoreRegular, scoreRemedial, statusOfLevel } from '../../lib/client/scoreDraft.js';
import { acceptedRowLevel } from '../../lib/client/sheetTotals.js';
import {
  AssessmentAreaCell, BookColgroup, BookHead, ToolsCell, bookLanguage, rowsHaveTools,
} from '../book/BookTableParts.js';
import DatePickerField from '../ui/DatePickerField.js';
import PhoneOutcomes from './PhoneOutcomes.js';

/**
 * One book page's outcomes with their scores: the printed book's table on a
 * computer, a card per outcome on a phone. `draft` holds each outcome's scores
 * (scoreDraft) and `onScore(outcome, scores)` gets them back changed. `caption`
 * names the table and `footer` closes it.
 */
export default function ScoreRows({ rows, draft, year, today, disabled = false, caption, footer, onScore }) {
  const isPhone = useIsPhone();
  const { lang: casLang, t, actor } = useCas();
  const calendar = actor?.calendar;
  const { lang, label, number, pick } = bookLanguage(casLang);
  // The Tools column only shows when some outcome names a tool.
  const showTools = rowsHaveTools(rows);
  const scoreOf = (row) => draft[row.outcome];
  const acceptedNow = (row) => acceptedRowLevel(row, scoreOf(row));
  const canUseRemedial = (row) => mayReassess(scoreOf(row), acceptedNow(row));
  const onRegular = (row, level) => onScore(row.outcome, scoreRegular(scoreOf(row), level, today));
  const onRemedial = (row, level) => onScore(row.outcome, scoreRemedial(scoreOf(row), level, today));
  const onDate = (row, patch) => onScore(row.outcome, changeScore(scoreOf(row), patch));

  if (isPhone) {
    return (
      <PhoneOutcomes
        sheet={{ year, today }}
        statusOf={(row) => statusOfLevel(acceptedNow(row))}
        {...{ rows, draft, calendar, disabled, showTools, canUseRemedial, onRegular, onRemedial, onDate, label, number, pick, lang, t }}
      />
    );
  }

  return (
    <div
      className="cas-book-scroll"
      tabIndex={0}
      role="region"
      aria-label={t(
        'Student assessment record; scroll horizontally for all columns',
        'विद्यार्थी मूल्याङ्कन अभिलेख; सबै स्तम्भ हेर्न दायाँ-बायाँ सार्नुहोस्',
      )}
    >
      <table className="cas-book-table" lang={lang}>
        <caption className="sr-only">{caption}</caption>
        <BookColgroup withTools={showTools} />
        <BookHead label={label} withTools={showTools} />
        <tbody>
          {rows.map((row) => {
            const value = scoreOf(row);
            const status = statusOfLevel(acceptedNow(row));
            const remedialDisabled = disabled || (!canUseRemedial(row) && value.remedialLevel == null);
            return (
              <tr key={row.outcome} className={status ? `cas-book-row-${status}` : ''}>
                <td className="cas-book-serial">{number(row.serial)}.</td>
                <th scope="row" className="cas-book-outcome">
                  {pick(row.titleEn, row.titleNe)}
                </th>
                <td>
                  <AssessmentAreaCell row={row} label={label} number={number} pick={pick} />
                </td>
                {showTools && <td><ToolsCell row={row} pick={pick} /></td>}
                <td>
                  <DatePickerField
                    className={`cas-book-input cas-book-day cas-book-date-${statusOfLevel(value.regularLevel)}`}
                    aria-label={t(`Regular date, outcome ${row.serial}`, `नियमित मिति, उपलब्धि ${row.serial}`)}
                    value={value.regularDate}
                    calendar={calendar}
                    lang={casLang}
                    placeholder="—"
                    disabled={disabled || value.regularLevel == null}
                    min={year.startDate}
                    max={today}
                    onChange={(regularDate) => onDate(row, { regularDate })}
                  />
                </td>
                <td>
                  <select
                    className="input cas-book-input cas-book-mark"
                    aria-label={`Regular mark, outcome ${row.serial}`}
                    value={value.regularLevel ?? ''}
                    disabled={disabled}
                    required={Boolean(value.regularDate)}
                    onChange={(event) => onRegular(row, event.target.value ? Number(event.target.value) : null)}
                  >
                    <LevelOptions number={number} />
                  </select>
                </td>
                <td>
                  <DatePickerField
                    className={`cas-book-input cas-book-day cas-book-date-${status || statusOfLevel(value.remedialLevel)}`}
                    aria-label={t(`Remedial date, outcome ${row.serial}`, `सहायतापछिको मिति, उपलब्धि ${row.serial}`)}
                    value={value.remedialDate}
                    calendar={calendar}
                    lang={casLang}
                    placeholder="—"
                    disabled={remedialDisabled || value.remedialLevel == null}
                    min={value.regularDate || year.startDate}
                    max={today}
                    onChange={(remedialDate) => onDate(row, { remedialDate })}
                  />
                </td>
                <td>
                  <select
                    className="input cas-book-input cas-book-mark"
                    aria-label={`Remedial mark, outcome ${row.serial}`}
                    value={value.remedialLevel ?? ''}
                    disabled={remedialDisabled}
                    required={Boolean(value.remedialDate)}
                    onChange={(event) => onRemedial(row, event.target.value ? Number(event.target.value) : null)}
                  >
                    <LevelOptions number={number} />
                  </select>
                </td>
              </tr>
            );
          })}
        </tbody>
        {footer}
      </table>
    </div>
  );
}

function LevelOptions({ number }) {
  return (
    <>
      <option value="">—</option>
      {[1, 2, 3, 4].map((level) => (
        <option key={level} value={level}>{number(level)}</option>
      ))}
    </>
  );
}
