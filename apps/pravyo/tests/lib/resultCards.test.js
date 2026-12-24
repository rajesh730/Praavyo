import { renderToStaticMarkup } from "react-dom/server";
import { internalExamResult } from "@pravyo/core/internalExamResult";
import { finalResult, subjectResultSheet } from "@pravyo/cas/lib/assessment/casResultSheet";
import InternalExamReport from "@pravyo/cas/components/report/InternalExamReport";
import ClassicReport from "@pravyo/cas/components/report/ClassicReport";

// What a family reads on the printed card: each table row as its cells' text.
const textOf = (html) => html.replace(/<[^>]*>/g, "").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").trim();
const rowsOf = (html) => [...html.matchAll(/<tr[^>]*>(.*?)<\/tr>/gs)]
  .map(([, row]) => [...row.matchAll(/<t[dh][^>]*>(.*?)<\/t[dh]>/gs)].map(([, cell]) => textOf(cell)));
const rowWith = (html, word) => rowsOf(html).find((cells) => cells.some((cell) => cell.includes(word)));

const SPLIT = { theoryFullMarks: 50, internalFullMarks: 50, fields: [{ id: "f1", name: "Project", fullMarks: 50 }] };
const internalSubjects = [
  { id: "nep", titleEn: "Nepali", titleNe: "नेपाली", creditHours: 5, structure: SPLIT },
  { id: "mat", titleEn: "Mathematics", titleNe: "गणित", creditHours: 5, structure: SPLIT },
];
const internalCard = (marks, over = {}) => {
  const result = internalExamResult({ subjects: internalSubjects, marks });
  return { snapshot: { examTitle: "First Terminal Exam", student: { name: "Ram", grade: "Grade 4" }, activities: [], subjects: result.subjects, fullMarks: result.fullMarks, gpa: result.gpa, ...over } };
};
const drawInternal = (card, lang) => renderToStaticMarkup(<InternalExamReport report={card} lang={lang} />);

const casSubject = (titleEn, levels, over = {}) => ({
  titleEn, titleNe: titleEn, ...subjectResultSheet({ creditHours: 5, themes: [{ key: titleEn, levels }], ...over }),
});
const casCard = (subjects, over = {}) => {
  const result = finalResult(subjects);
  return { status: "PUBLISHED", snapshot: { examTitle: "First Terminal Exam", student: { name: "Sita", grade: "Grade 3" }, subjects, gpa: result.gpa, totalCreditHours: result.totalCreditHours, ...over } };
};
const drawCas = (card, lang) => renderToStaticMarkup(<ClassicReport report={card} lang={lang} />);

describe("internal exam card", () => {
  it("prints NG for a written paper the student didn't attempt, and keeps the internal grade", () => {
    const html = drawInternal(internalCard({ nep: { theory: 45, internal: { f1: 45 } }, mat: { absent: true, internal: { f1: 48 } } }));
    expect(rowWith(html, "Mathematics")).toEqual(["2", "Mathematics", "100", "5", "NG", "A+", "NG", "-"]);
    expect(rowWith(html, "Nepali")).toEqual(["1", "Nepali", "100", "5", "A+", "A+", "A+", "4.0"]);
    expect(html).not.toContain("ABS");
  });

  it("shows '-' for the GPA while a subject is NG, and says so in the remark", () => {
    const html = drawInternal(internalCard({ nep: { theory: 45, internal: { f1: 45 } }, mat: { absent: true, internal: { f1: 48 } } }));
    expect(rowWith(html, "Grade Point Average (GPA)").at(-1)).toBe("-");
    expect(html).toContain("One or more subjects were not attempted.");
  });

  it("prints the GPA as a number only, never as a letter", () => {
    const html = drawInternal(internalCard({ nep: { theory: 45, internal: { f1: 45 } }, mat: { theory: 40, internal: { f1: 40 } } }));
    expect(rowWith(html, "Grade Point Average (GPA)")).toEqual(["", "", "200", "Grade Point Average (GPA):", "3.80"]);
    expect(html).not.toContain("Average Grade");
    expect(html).toContain("Excellent result. Keep it up.");
  });

  it("gives NG no grade point on the printed scale", () => {
    const html = drawInternal(internalCard({ nep: { theory: 45, internal: { f1: 45 } }, mat: { theory: 40, internal: { f1: 40 } } }));
    expect(rowWith(html, "Not Graded")).toEqual(["00 - 35", "NG", "Not Graded", "-"]);
  });

  it("keeps the figures of a card published before the change", () => {
    const [nepali, maths] = internalCard({ nep: { theory: 45, internal: { f1: 45 } }, mat: { theory: 10, internal: { f1: 10 } } }).snapshot.subjects;
    const html = drawInternal({ snapshot: { subjects: [nepali, { ...maths, gradePoint: 0 }], fullMarks: 200, gpa: 2, overallGrade: "C" } });
    expect(rowWith(html, "Mathematics").slice(-2)).toEqual(["NG", "0.0"]);
    expect(rowWith(html, "Not Graded").at(-1)).toBe("0.0");
    expect(rowWith(html, "Grade Point Average (GPA)").at(-1)).toBe("2.00");
    expect(html).toContain("Acceptable. More effort is needed.");
    expect(html).not.toContain("Average Grade");
  });
});

it("asks for extra support only when a subject the student attempted is NG", () => {
  const low = { theory: 10, internal: { f1: 5 } }, missed = { absent: true, internal: { f1: 48 } };
  const cards = [
    drawInternal(internalCard({ nep: low, mat: missed })), drawInternal(internalCard({ nep: low, mat: { theory: 45, internal: { f1: 45 } } })),
    drawCas(casCard([casSubject("Nepali", [1, 1]), casSubject("Mathematics", [null], { notAttempted: true })])),
    drawCas(casCard([casSubject("Nepali", [1, 1]), casSubject("Mathematics", [4, 4])])),
  ];
  for (const html of cards) expect(html).toContain("One or more subjects are not graded. Extra support is needed.");
  // A subject outside the GPA doesn't choose the remark.
  const extra = casSubject("Computer", [null], { notAttempted: true, countsInGpa: false });
  expect(drawCas(casCard([casSubject("Nepali", [4, 4]), extra]))).toContain("Outstanding result. Keep it up!");
  expect(drawInternal(internalCard({ nep: { theory: 45, internal: { f1: 45 } }, mat: missed }), "ne")).toContain("एक वा बढी विषयको परीक्षा दिइएको छैन।");
});

it("says on both cards when that student's result was corrected, and nothing on the others", () => {
  const internal = (over) => textOf(drawInternal(internalCard({ nep: { theory: 45, internal: { f1: 45 } } }, { issueDate: "2083/09/01", ...over })));
  const cas = (over) => textOf(drawCas(casCard([casSubject("Nepali", [4, 4])], { issueDate: "2083/09/01", ...over })));
  for (const card of [internal, cas]) {
    expect(card({ correctedOn: "2083/09/09" })).toMatch(/Issue Date: 2083\/09\/01\s*Corrected: 2083\/09\/09/);
    expect(card({})).not.toContain("Corrected");
  }
});

describe("CAS card", () => {
  it("prints NG for a subject the student didn't attempt, and '-' for the GPA", () => {
    const html = drawCas(casCard([casSubject("Nepali", [4, 4]), casSubject("Mathematics", [null, null], { notAttempted: true })]));
    expect(rowWith(html, "Mathematics")).toEqual(["2", "Mathematics", "5", "-", "NG", "Not graded"]);
    expect(rowWith(html, "GPA:").at(-1)).toBe("GPA: -");
    expect(html).toContain("One or more subjects were not attempted.");
    expect(html).not.toContain("Not attended");
  });

  it("prints the GPA as a number only, never as a letter", () => {
    const html = drawCas(casCard([casSubject("Nepali", [4, 4]), casSubject("Mathematics", [3, 3, 4])]));
    expect(rowWith(html, "GPA:").at(-1)).toBe("GPA: 3.80");
    expect(html).not.toContain("Average Grade");
    expect(html).toContain("Excellent result. Keep it up.");
  });

  it("uses the book's Nepali word for C", () => {
    const html = drawCas(casCard([casSubject("Nepali", [2, 2, 1])]), "ne");
    expect(rowWith(html, "Nepali").at(-1)).toBe("ग्राह्य");
    expect(html).toContain("ग्राह्य। थप प्रयास आवश्यक छ।");
  });

  it("keeps the remark of a card published before the change", () => {
    const html = drawCas({ status: "PUBLISHED", snapshot: { subjects: [casSubject("Nepali", [4, 4])], gpa: 3.2, totalCreditHours: 5, overallGrade: "B+" } });
    expect(rowWith(html, "GPA:").at(-1)).toBe("GPA: 3.20");
    expect(html).toContain("Very good result. Go ahead for better performance.");
  });
});
