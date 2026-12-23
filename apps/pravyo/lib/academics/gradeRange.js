import { GRADE_CATALOG, normalizeGradeValue } from "@/lib/academics/schoolGrades";

/** "Grades 1–10", "Nursery–Grade 3", "Grades 1–3, Grade 7"; "" for no grades. */
export function gradeRangeText(grades) {
  const names = [...new Set((grades || []).filter(Boolean).map((grade) => normalizeGradeValue(grade) || String(grade)))];
  const known = GRADE_CATALOG.filter((grade) => names.includes(grade));
  const runs = [];
  known.forEach((grade) => {
    const at = GRADE_CATALOG.indexOf(grade);
    const run = runs[runs.length - 1];
    if (run && run.end === at - 1) run.end = at;
    else runs.push({ start: at, end: at });
  });
  const text = runs.flatMap(({ start, end }) => {
    const [first, last] = [GRADE_CATALOG[start], GRADE_CATALOG[end]];
    if (end - start < 2) return GRADE_CATALOG.slice(start, end + 1);
    return first.startsWith("Grade ") ? `Grades ${first.slice(6)}–${last.slice(6)}` : `${first}–${last}`;
  });
  return [...text, ...names.filter((name) => !known.includes(name))].join(", ");
}
