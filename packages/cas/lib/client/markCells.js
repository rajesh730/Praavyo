/**
 * The cells of the internal exam mark tables: what a cell shows, what may be
 * typed in it, and what is sent to be saved. Pure, so the computer's table and
 * the phone's list follow the same rules.
 *
 * NG means the student didn't attempt the exam (owner, 2026-12-23). It is
 * typed for the written paper and the internal marks stay beside it. A subject
 * with no written paper says it on its internal marks, for all of them at
 * once. A blank is only "not entered yet": never NG, never 0.
 *
 * `saved` is the stored entry { theory, internal, absent } and `typed` holds
 * the unsaved text by column key.
 */
const NG = 'NG';
// Teachers typed AB before 2026-12-23, and still may.
const NG_TEXT = /^(n|ng|a|ab|abs|absent)$/i;
const NG_TYPING = /^(n|ng|a|ab|abs|abse|absen|absent)$/i;
const NUMBER_TYPING = /^\d{0,4}(\.\d{0,2})?$/;

export function columnsOf(subject) {
  return subject.columns?.length
    ? subject.columns
    : [{ key: 'TH', part: 'theory', label: 'TH', fullMarks: subject.fullMarks }];
}

/** A column's label in words: TH and INT are the printed card's short names. */
export const columnName = (label, t) => ({ TH: t('Theory', 'सैद्धान्तिक'), INT: t('Internal', 'आन्तरिक') }[label] || label);

/** The part NG is typed in: the written paper, else the internal marks. */
export function examPart(subject) {
  return columnsOf(subject).some((column) => column.part === 'theory') ? 'theory' : 'internal';
}

const examColumns = (subject) => columnsOf(subject).filter((column) => column.part === examPart(subject));

/** Whether the student didn't attempt the exam, counting what is typed so far. */
export function isNotAttempted(subject, saved, typed = {}) {
  const texts = examColumns(subject).filter((column) => Object.hasOwn(typed, column.key)).map((column) => typed[column.key]);
  if (texts.some((text) => NG_TEXT.test(text))) return true;
  return texts.length ? false : Boolean(saved?.absent);
}

/** The text in a cell: what is typed, else NG, else the saved mark, else blank. */
export function cellText(subject, saved, typed = {}, column) {
  if (Object.hasOwn(typed, column.key)) return typed[column.key];
  if (column.part === examPart(subject) && isNotAttempted(subject, saved, typed)) return NG;
  const mark = column.part === 'theory' ? saved?.theory ?? saved?.marks : saved?.internal?.[column.key];
  return mark === null || mark === undefined ? '' : String(mark);
}

/** Why a keystroke is refused: 'high' (above the full marks), 'text' (not a mark), or ''. */
export function typingProblem(subject, column, text) {
  if (NG_TYPING.test(text) && column.part === examPart(subject)) return '';
  if (!NUMBER_TYPING.test(text)) return 'text';
  return Number(text) > column.fullMarks ? 'high' : '';
}

/** A subject's typed cells after `text` goes into one of them; a cell back at its saved text is dropped. */
export function typeCell(subject, saved, typed = {}, column, text) {
  const next = { ...typed };
  if (column.part === examPart(subject)) {
    // NG covers the whole exam, and a mark takes it off the whole exam.
    for (const { key } of examColumns(subject)) {
      if (NG_TEXT.test(text) || NG_TEXT.test(next[key] ?? '')) delete next[key];
    }
  }
  const before = cellText(subject, saved, {}, column);
  const unchanged = before === NG ? /^(ng|ab|absent)$/i.test(text) : text === before;
  if (unchanged) delete next[column.key];
  else next[column.key] = text;
  return next;
}

/** The phone's NG button. Switched off, the saved marks (or blanks) come back. */
export function setNotAttempted(subject, saved, typed, on) {
  const columns = examColumns(subject);
  if (on) return typeCell(subject, saved, typed, columns[0], NG);
  const next = { ...typed };
  for (const { key } of columns) delete next[key];
  if (saved?.absent) next[columns[0].key] = '';
  return next;
}

/** A cell's text as a mark: a number, NG, null when blank, undefined when it is neither. */
function valueOf(subject, column, text) {
  const value = String(text ?? '').trim();
  if (!value) return null;
  if (NG_TEXT.test(value)) return column.part === examPart(subject) ? NG : undefined;
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return undefined;
  return Number(value) <= (column.fullMarks || 0) ? Number(value) : undefined;
}

/** The keys of typed cells that can't be saved. */
export function invalidCells(subject, typed = {}) {
  return columnsOf(subject)
    .filter((column) => Object.hasOwn(typed, column.key) && valueOf(subject, column, typed[column.key]) === undefined)
    .map((column) => column.key);
}

/** What to save for one student's typed cells: only what changed. */
export function draftChange(subject, typed) {
  const change = {};
  const notAttempted = isNotAttempted(subject, null, typed);
  for (const column of columnsOf(subject)) {
    if (!Object.hasOwn(typed, column.key)) continue;
    if (column.part === examPart(subject)) {
      change.absent = notAttempted;
      if (notAttempted) continue;
    }
    const mark = valueOf(subject, column, typed[column.key]);
    if (column.part === 'theory') change.theory = mark;
    else change.internal = { ...change.internal, [column.key]: mark };
  }
  return change;
}

/**
 * How many marks of a step are entered. NG is entered. Internal marks beside
 * an NG are not asked for, but half of them are still missing.
 */
export function progressIn(subject, part, saved, typed = {}) {
  const columns = columnsOf(subject).filter((column) => column.part === part);
  const entered = columns.filter((column) => String(cellText(subject, saved, typed, column)).trim()).length;
  if (!entered && part !== examPart(subject) && isNotAttempted(subject, saved, typed)) return { entered: 0, total: 0 };
  return { entered, total: columns.length };
}
