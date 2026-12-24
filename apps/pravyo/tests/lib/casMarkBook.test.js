import { renderToStaticMarkup } from "react-dom/server";
import { rememberValue } from "@pravyo/ui/rememberedState";
import { useCas } from "@pravyo/cas/components/layout/CasLayout";
import { useCasQuery } from "@pravyo/cas/lib/client/useCas";
import AssessmentPage from "@pravyo/cas/components/assessment/AssessmentPage";
import AssessmentBook from "@pravyo/cas/components/assessment/AssessmentBook";

jest.mock("@pravyo/cas/components/layout/CasLayout", () => ({ useCas: jest.fn() }));
jest.mock("@pravyo/cas/lib/client/useCas", () => ({
  useCasQuery: jest.fn(),
  useCasMutation: () => ({ run: jest.fn(), pending: false, error: "", success: "", setError: jest.fn(), setSuccess: jest.fn() }),
}));

const t = (en) => en;
const text = (html) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"');
const buttonsOf = (html) => [...html.matchAll(/<button[^>]*>(.*?)<\/button>/gs)].map(([, inner]) => inner.replace(/<[^>]*>/g, "").trim());
const year = { id: "y1", label: "2083", startDate: "2026-04-14" };
const maths = { id: "mat", titleEn: "Mathematics", titleNe: "" };

const sheet = (over) => ({
  year, exam: { id: "e1" }, grade: "Grade 1", subject: maths, student: { id: "s1", name: "Ram Rai", rollNumber: "5" },
  theme: { key: "T1", titleEn: "Numbers", titleNe: "", sequence: 1, workingHours: null }, today: "2026-12-23",
  rows: [{ outcome: "o1", serial: 1, titleEn: "Counts to ten", titleNe: "", attempts: [], regularLevel: null, remedialLevel: null, revision: 0 }],
  themeRemarks: "", canRecord: true, locked: false, resultAvailable: true, subjectMarked: false, notAttempted: false, ...over,
});

beforeEach(() => {
  useCas.mockReturnValue({
    school: { grades: ["Grade 1"], gradeSections: {} }, academicYear: year, setYearId: () => {}, lang: "en", t,
    api: { audience: "school", cas: (path) => `/api/cas${path}` },
  });
});

describe("Didn't attempt in the CAS mark book", () => {
  const book = (over, onNext = () => {}) => text(renderToStaticMarkup(
    <AssessmentBook sheet={sheet(over)} t={t} onDraftChange={() => {}} onSavingChange={() => {}} onSaved={() => {}} onNext={onNext} />,
  ));

  it("is offered while the subject has no marks", () => {
    expect(buttonsOf(book())).toContain("Didn't attempt (NG)");
  });

  it("isn't offered once the subject has a mark in any theme, is published, or can only be read", () => {
    for (const over of [{ subjectMarked: true }, { locked: true }, { canRecord: false }]) {
      expect(book(over)).not.toContain("Didn't attempt");
    }
  });

  it("shows NG instead of an empty score table, with a way back", () => {
    const html = book({ notAttempted: true });
    expect(html).toContain("Ram Rai didn't attempt Mathematics in this exam: NG");
    expect(html).not.toContain("<table");
    expect(buttonsOf(html)).toEqual(["Next student", "Enter marks instead"]);
  });

  it("can't be taken back after the result is published", () => {
    const html = book({ notAttempted: true, locked: true });
    expect(html).toContain("This result is published");
    expect(buttonsOf(html)).toEqual(["Next student"]);
  });
});

it("counts a student marked NG as done in the student list", () => {
  rememberValue("cas-assessment:grade", "Grade 1");
  rememberValue("cas-assessment:subject", "mat");
  const answers = {
    "/api/cas/exams?": { exams: [{ id: "e1", name: "First Terminal", isCurrent: true }], assignments: [] },
    "/api/cas/curriculum?": [maths],
    "/api/cas/themes?": { themes: [{ key: "T1", titleEn: "Numbers", sequence: 1 }] },
    "/api/cas/students?": [
      { id: "s1", name: "Ram Rai", rollNumber: "5", markProgress: { assessed: 0, total: 6, notAttempted: true } },
      { id: "s2", name: "Sita Rai", rollNumber: "6", markProgress: { assessed: 0, total: 6, notAttempted: false } },
    ],
  };
  useCasQuery.mockImplementation((path) => {
    const key = path && Object.keys(answers).find((start) => path.startsWith(start));
    return { data: key ? answers[key] : null, loading: false, error: "", reload: () => {}, setData: () => {} };
  });
  const html = text(renderToStaticMarkup(<AssessmentPage />));
  expect(html).toContain("🟢 5 - Ram Rai (NG)");
  expect(html).toContain("🔴 6 - Sita Rai (0/6)");
});
