import { stripWritingMarkup } from "@/lib/writing/writingMarkup";

// Two long texts would make a table too large for a phone: then a whole part is marked instead.
const MAX_CELLS = 1_000_000;

/** What stayed, went and came between two lists, in reading order. */
function compare(before, after) {
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) start += 1;
  let end = 0;
  while (end < before.length - start && end < after.length - start && before.at(-1 - end) === after.at(-1 - end)) end += 1;
  const a = before.slice(start, before.length - end);
  const b = after.slice(start, after.length - end);
  const middle = [];
  if (a.length * b.length > MAX_CELLS) {
    a.forEach((text) => middle.push(["removed", text]));
    b.forEach((text) => middle.push(["added", text]));
  } else {
    const same = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
    for (let i = a.length - 1; i >= 0; i -= 1) {
      for (let j = b.length - 1; j >= 0; j -= 1) same[i][j] = a[i] === b[j] ? same[i + 1][j + 1] + 1 : Math.max(same[i + 1][j], same[i][j + 1]);
    }
    let i = 0;
    let j = 0;
    while (i < a.length || j < b.length) {
      if (i < a.length && j < b.length && a[i] === b[j]) { middle.push(["same", a[i]]); i += 1; j += 1; }
      else if (i < a.length && (j === b.length || same[i + 1][j] >= same[i][j + 1])) { middle.push(["removed", a[i]]); i += 1; }
      else { middle.push(["added", b[j]]); j += 1; }
    }
  }
  return [...before.slice(0, start).map((text) => ["same", text]), ...middle, ...before.slice(before.length - end).map((text) => ["same", text])];
}

const join = (rows) => rows.reduce((parts, [kind, text]) => {
  const last = parts.at(-1);
  if (last?.kind === kind) last.text += text;
  else parts.push({ kind, text });
  return parts;
}, []);

/**
 * The changes between two versions of one piece, as parts to show in a row:
 * `[{ kind: "same" | "added" | "removed", text }]`. Line by line first, then
 * word by word inside the lines that changed.
 */
export function markChanges(before, after) {
  const lines = (text) => stripWritingMarkup(text).split(/(?<=\n)/);
  const words = (text) => text.split(/(\s+)/).filter(Boolean);
  const rows = [];
  let removed = "";
  let added = "";
  const close = () => {
    if (removed && added) rows.push(...compare(words(removed), words(added)));
    else if (removed) rows.push(["removed", removed]);
    else if (added) rows.push(["added", added]);
    removed = "";
    added = "";
  };
  for (const [kind, text] of compare(lines(before), lines(after))) {
    if (kind === "removed") removed += text;
    else if (kind === "added") added += text;
    else { close(); rows.push([kind, text]); }
  }
  close();
  return join(rows);
}

/** Did anything a reader sees change? */
export const hasChanges = (before, after) =>
  Boolean(before) && (before.title !== after.title || stripWritingMarkup(before.content) !== stripWritingMarkup(after.content));
