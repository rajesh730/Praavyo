'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { LEVEL_LABELS, LEVEL_LABELS_NE } from '../ui/Kit.js';
import { AssessmentAreaCell, ToolsCell } from '../book/BookTableParts.js';
import DatePickerField from '../ui/DatePickerField.js';

/**
 * The assessment book on a phone: one card per learning outcome with four
 * large score buttons, instead of a table wider than the screen. The rules
 * (dates, extra support, locking) stay with AssessmentBook.
 */
export default function PhoneOutcomes({
  rows, draft, sheet, calendar, disabled, showTools, statusOf, canUseRemedial,
  onRegular, onRemedial, onDate, label, number, pick, lang, t,
}) {
  return (
    <ol className="m-0 list-none space-y-3 p-0" lang={lang}>
      {rows.map((row) => (
        <OutcomeCard
          key={row.outcome}
          {...{ row, sheet, calendar, disabled, showTools, label, number, pick, lang, t, onRegular, onRemedial, onDate }}
          value={draft[row.outcome]}
          status={statusOf(row)}
          remedial={canUseRemedial(row)}
        />
      ))}
    </ol>
  );
}

const EDGE = { needs: 'border-l-danger', support: 'border-l-warning', ok: 'border-l-success' };

function OutcomeCard({
  row, value, sheet, calendar, disabled, showTools, status, remedial, label, number, pick, lang, t, onRegular, onRemedial, onDate,
}) {
  const [details, setDetails] = useState(false);
  return (
    <li className={`rounded-card border border-l-4 border-line bg-surface p-3.5 ${EDGE[status] || 'border-l-line-strong'}`}>
      <p className="flex gap-2 text-base font-medium leading-snug text-ink">
        <span className="shrink-0 text-muted">{number(row.serial)}.</span>
        <span>{pick(row.titleEn, row.titleNe)}</span>
      </p>

      <LevelButtons
        name={t(`Score for outcome ${row.serial}`, `उपलब्धि ${row.serial} को अङ्कन`)}
        value={value.regularLevel}
        disabled={disabled}
        onChoose={(level) => onRegular(row, level)}
        {...{ number, lang }}
      />
      {value.regularLevel != null && (
        <DateLine
          value={value.regularDate}
          calendar={calendar}
          min={sheet.year.startDate}
          max={sheet.today}
          disabled={disabled}
          onChange={(date) => onDate(row, { regularDate: date })}
          onClear={() => onRegular(row, null)}
          t={t}
        />
      )}

      {(remedial || value.remedialLevel != null) && (
        <div className="mt-3 rounded-control bg-surface-2 p-3">
          <p className="text-sm font-semibold text-ink">{label('After extra support', 'थप सहायतापछि')}</p>
          <LevelButtons
            name={t(`Score after extra support, outcome ${row.serial}`, `थप सहायतापछि, उपलब्धि ${row.serial}`)}
            value={value.remedialLevel}
            disabled={disabled}
            onChoose={(level) => onRemedial(row, level)}
            {...{ number, lang }}
          />
          {value.remedialLevel != null && (
            <DateLine
              value={value.remedialDate}
              calendar={calendar}
              min={value.regularDate || sheet.year.startDate}
              max={sheet.today}
              disabled={disabled}
              onChange={(date) => onDate(row, { remedialDate: date })}
              onClear={() => onRemedial(row, null)}
              t={t}
            />
          )}
        </div>
      )}

      <button
        type="button"
        className="mt-1 flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm font-medium text-brand"
        aria-expanded={details}
        onClick={() => setDetails(!details)}
      >
        {t('What to check', 'के जाँच्ने')}
        <ChevronDown size={16} aria-hidden className={`transition-transform ${details ? 'rotate-180' : ''}`} />
      </button>
      {details && (
        <div className="space-y-3 border-t border-line pt-3 text-sm text-body">
          <div>
            <p className="mb-1 font-semibold text-ink">{label('Assessment areas', 'परीक्षण गर्ने पक्ष')}</p>
            <AssessmentAreaCell row={row} label={label} number={number} pick={pick} />
          </div>
          {showTools && (
            <div>
              <p className="mb-1 font-semibold text-ink">{label('Tools', 'साधन')}</p>
              <ToolsCell row={row} pick={pick} />
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function LevelButtons({ name, value, disabled, onChoose, number, lang }) {
  const labels = lang === 'ne' ? LEVEL_LABELS_NE : LEVEL_LABELS;
  return (
    <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-label={name}>
      {[1, 2, 3, 4].map((level) => {
        const on = value === level;
        return (
          <button
            key={level}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => onChoose(level)}
            className={`flex min-h-14 flex-col items-center justify-center rounded-control border px-0.5 ${on ? 'border-brand bg-brand text-white' : 'border-line-strong bg-surface text-ink disabled:opacity-50'}`}
          >
            <span className="text-lg font-bold leading-none">{number(level)}</span>
            <span className={`mt-1 text-xs leading-none ${on ? '' : 'text-muted'}`}>{labels[level]}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The day of the score, which fills itself; tapping it opens the calendar. */
function DateLine({ value, calendar, min, max, disabled, onChange, onClear, t }) {
  return (
    <div className="mt-2 flex min-h-11 items-center gap-3 text-sm">
      <DatePickerField
        aria-label={t('Assessment date', 'मूल्याङ्कन मिति')}
        className={`flex min-h-11 items-center gap-2 text-left font-medium ${value ? 'text-body' : 'text-danger'}`}
        placeholder={t('Date missing', 'मिति छैन')}
        lang={t('en', 'ne')}
        {...{ value, calendar, min, max, disabled, onChange }}
      />
      {!disabled && (
        <button type="button" className="ml-auto min-h-11 shrink-0 font-medium text-muted" onClick={onClear}>{t('Clear score', 'अङ्क हटाउनुहोस्')}</button>
      )}
    </div>
  );
}
