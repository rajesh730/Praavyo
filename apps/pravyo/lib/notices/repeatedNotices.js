import { kathmanduToday } from "@pravyo/core/casDates";

const idOf = (row) => `${row.noticeType}:${row.id}`;

/**
 * For a page that marks its notices read by opening: what was unread stays
 * "new" until the page is left. `newIds`: a Set the page keeps meanwhile.
 */
export function seenRows(rows, newIds) {
  rows.filter((row) => !row.isRead).forEach((row) => newIds.add(idOf(row)));
  return rows.map((row) => ({ ...row, isRead: true, isNew: newIds.has(idOf(row)) }));
}

/** The same words, opening the same place, on the same day in Nepal. */
function sameNotice(row) {
  const at = new Date(row.publishedAt || NaN);
  return [row.title, row.message, row.href, Number.isNaN(at.getTime()) ? "" : kathmanduToday(at)].map((part) => String(part || "").trim()).join("\u0000");
}

/**
 * A notice sent twice, or to two groups, reaches the same person twice. This
 * shows it once: the newest copy, with the others in `copies`, read as soon as
 * one of them was. A reminder on another day is a notice of its own, and one
 * that needs an answer (`needsAnswer`) always stands alone.
 *
 * `rows`: newest first, as { title, message, href, publishedAt, isRead }.
 */
export function foldRepeats(rows = []) {
  const shown = [];
  const byNotice = new Map();
  for (const row of rows) {
    const key = row.needsAnswer ? null : sameNotice(row);
    const kept = key === null ? null : byNotice.get(key);
    if (kept) {
      kept.copies.push(row);
      kept.isRead = Boolean(kept.isRead || row.isRead);
      continue;
    }
    const first = { ...row, copies: [] };
    if (key !== null) byNotice.set(key, first);
    shown.push(first);
  }
  return shown;
}
