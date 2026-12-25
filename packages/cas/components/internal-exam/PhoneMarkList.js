'use client';

/**
 * Mark entry on a phone: one subject, one student per row, one large box per
 * mark. NG (didn't attempt the exam) is a button because a phone's number pad
 * can't type letters; `ngHere` is false in the step that doesn't ask for it.
 * Extra activities use it too: an activity is then the "subject" (`pickLabel`).
 * A row with `locked` can only be read.
 *
 * All text and rules stay with the page that uses it; this only draws them.
 */
export default function PhoneMarkList({
  t, subjects, subject, onSubject, columns, rows, readOnly,
  cellText, isDirty, onType, onKeyDown, ngHere, notAttempted, onNotAttempted, status, pickLabel = t('Subject', 'विषय'),
}) {
  const single = columns.length === 1;
  const takers = rows.filter(({ student }) => student.takes.includes(subject.id));
  const nameOf = (item) => t(item.titleEn, item.titleNe) || item.code;
  // Tabs for a few short names; a list for more, so the marks stay near the top.
  const asTabs = subjects.length <= 3 && subjects.every((item) => nameOf(item).length <= 16);

  return (
    <>
      {subjects.length > 1 && (asTabs ? (
        <div className="tabs mb-3" role="tablist" aria-label={pickLabel}>
          {subjects.map((item) => (
            <button key={item.id} type="button" role="tab" className="tab" aria-selected={item.id === subject.id} onClick={() => onSubject(item.id)}>{nameOf(item)}</button>
          ))}
        </div>
      ) : (
        <select className="input mb-3 w-full" aria-label={pickLabel} value={subject.id} onChange={(event) => onSubject(event.target.value)}>
          {subjects.map((item) => <option key={item.id} value={item.id}>{nameOf(item)}</option>)}
        </select>
      ))}

      <section className="card overflow-hidden p-0">
        <header className="flex items-baseline justify-between gap-3 border-b border-line px-3.5 py-2.5">
          {/* With a choice above, its name already stands there. */}
          {subjects.length === 1 && <h2 className="min-w-0 text-base">{nameOf(subject)}</h2>}
          <p className="ml-auto shrink-0 text-sm text-muted">
            {single
              ? t(`Out of ${columns[0].fullMarks}`, `पूर्णाङ्क ${columns[0].fullMarks}`)
              : t(`${columns.length} parts`, `${columns.length} भाग`)}
          </p>
        </header>
        {!takers.length && (
          <p className="px-3.5 py-6 text-center text-sm text-muted">{t('No student here takes this subject.', 'यहाँ यो विषय लिने विद्यार्थी छैनन्।')}</p>
        )}
        <ul className="m-0 list-none divide-y divide-line p-0">
          {takers.map((row) => {
            const { student } = row;
            const ng = ngHere && notAttempted(student.id);
            const rowIndex = rows.indexOf(row);
            const canType = !readOnly && !row.locked;
            const ngButton = ngHere && canType && (
              <button
                type="button"
                aria-pressed={ng}
                aria-label={ng
                  ? t(`${student.name} didn't attempt the exam. Tap to enter a mark.`, `${student.name} ले परीक्षा दिएन। अङ्क लेख्न थिच्नुहोस्।`)
                  : t(`${student.name} didn't attempt the exam`, `${student.name} ले परीक्षा दिएन`)}
                onClick={() => onNotAttempted(student, subject, !ng)}
                className={`h-12 shrink-0 rounded-control border px-3 text-sm font-semibold ${ng ? 'border-danger bg-danger text-white' : 'border-line-strong bg-surface text-muted'}`}
              >
                NG
              </button>
            );
            const box = (column) => {
              const text = cellText(student.id, subject.id, column);
              if (!canType) return <span className="grid h-12 min-w-16 place-items-center text-lg font-semibold tabular-nums text-ink">{text || '—'}</span>;
              const invalid = row.invalid.has(`${subject.id}:${column.key}`);
              return (
                <input
                  id={`mark-${student.id}-${subject.id}-${column.key}`}
                  value={text}
                  inputMode="decimal"
                  enterKeyHint="next"
                  autoComplete="off"
                  aria-label={`${student.name} ${subject.titleEn} ${column.label} out of ${column.fullMarks}`}
                  aria-invalid={invalid}
                  onFocus={(event) => event.target.select()}
                  onChange={(event) => onType(student, subject, column, event.target.value.trim())}
                  onKeyDown={(event) => onKeyDown(event, rowIndex, subject.id, column.key)}
                  className={`!h-12 !px-1 text-center !text-lg font-semibold tabular-nums ${single ? '!w-20' : 'w-full'} ${invalid ? '!border-danger !bg-danger-soft' : isDirty(student.id, subject.id, column.key) ? '!border-brand !bg-brand-soft' : ''}`}
                />
              );
            };
            return (
              <li key={student.id} className="px-3.5 py-2.5">
                <div className="flex items-center gap-2.5">
                  <span className="w-7 shrink-0 text-sm tabular-nums text-muted">{student.rollNumber || '—'}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium leading-snug text-ink">{student.name}</span>
                    {!single && status(student)}
                  </span>
                  {single && !ng && box(columns[0])}
                  {ng && <span className="text-sm font-semibold text-danger">{t("Didn't attempt", 'परीक्षा नदिएको')}{!canType && '\u00a0· NG'}</span>}
                  {ngButton}
                </div>
                {!single && !ng && (
                  <div className="mt-2 grid grid-cols-3 gap-2 pl-9">
                    {columns.map((column) => (
                      <label key={column.key} className="flex min-w-0 flex-col justify-end">
                        <span className="mb-1 text-xs leading-tight text-muted">{column.label} / {column.fullMarks}</span>
                        {box(column)}
                      </label>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
