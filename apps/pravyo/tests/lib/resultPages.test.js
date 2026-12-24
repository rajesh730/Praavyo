import { renderToStaticMarkup } from "react-dom/server";
import { useCas } from "@pravyo/cas/components/layout/CasLayout";
import { useCasQuery } from "@pravyo/cas/lib/client/useCas";
import StudentResultPage, { StudentBreakdown } from "@pravyo/cas/components/result/StudentResultPage";
import InternalResultsPage from "@pravyo/cas/components/internal-exam/InternalResultsPage";
import InternalExamsPage from "@pravyo/cas/components/internal-exam/InternalExamsPage";
import ManageExamsPage from "@pravyo/cas/components/exams/ManageExamsPage";
import CasPublishRoute from "@/app/school/cas/exams/publish/page";
import InternalPublishRoute from "@/app/school/internal-exam/exams/publish/page";

jest.mock("@pravyo/cas/components/layout/CasLayout", () => ({ useCas: jest.fn() }));
jest.mock("@pravyo/cas/lib/client/useCas", () => ({
  useCasQuery: jest.fn(),
  useCasMutation: () => ({ run: jest.fn(), pending: false, error: "", success: "" }),
  casFetch: jest.fn(),
}));

const t = (en) => en;
const text = (html) => html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"');
const buttonsOf = (html) => [...html.matchAll(/<button[^>]*>(.*?)<\/button>/gs)].map(([, inner]) => inner.replace(/<[^>]*>/g, "").trim());
const linkTo = (html, name) => [...html.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gs)].find(([, , inner]) => inner.replace(/<[^>]*>/g, "").trim() === name)?.[1];
const SUBJECTS_LINK = 'href="/school/dashboard?tab=subjects"';

/** Draw a page with the given answers, chosen by the start of the address asked. */
function draw(page, answers, loading = []) {
  const year = { id: "y1", label: "2083" };
  useCas.mockReturnValue({
    school: { grades: ["Grade 1"], gradeSections: {} }, years: [year], academicYear: year, setYearId: () => {},
    actor: { role: "SCHOOL_ADMIN", calendar: "BS" }, lang: "en", t,
    api: { audience: "school", cas: (path) => `/api/cas${path}`, internal: (path = "") => `/api/cas/internal-exams${path}` },
  });
  useCasQuery.mockImplementation((path) => {
    const key = path && Object.keys(answers).find((start) => path.startsWith(start));
    return { data: key ? answers[key] : null, loading: Boolean(path && loading.some((start) => path.startsWith(start))), refreshing: false, error: "", reload: () => {} };
  });
  return text(renderToStaticMarkup(page));
}

describe("Student Result", () => {
  const maths = { subjectId: "mat", titleEn: "Mathematics", outcomeCount: 6, assessedCount: 6, achievement: 80, grade: "A", gradePoint: 3.6, creditHours: 5, themes: [] };
  const computer = { ...maths, subjectId: "com", titleEn: "Computer", creditHours: null };
  const student = (status, subjects, snapshot) => ({
    id: `s-${status}`, name: "Ram Rai", rollNumber: "5", status, coverage: 100, fullyAssessed: true,
    report: { status, snapshot: { student: { name: "Ram Rai" }, subjects, gpa: 3.6, ...snapshot } },
  });
  const page = (students, exams = [{ id: "e1", name: "First Terminal", isCurrent: true }], loading) => draw(<StudentResultPage />, {
    "/api/cas/exams?": { exams, assignments: [{ id: "a1", exam: "e1", subject: "mat", themeKey: "T1" }] },
    "/api/cas/curriculum?": [{ id: "mat", titleEn: "Mathematics", themes: [{ key: "T1", titleEn: "Numbers", sequence: 1 }] }],
    "/api/cas/results/cards?": { resultAvailable: true, students },
  }, loading);

  it("leads to Publish results for the exam on screen", () => {
    expect(linkTo(page([student("PREVIEW", [maths])]), "Publish results")).toBe("/school/cas/exams/publish?exam=e1");
  });

  it("never says a grade has no students while the exams still load, or when there is no exam", () => {
    const waiting = draw(<StudentResultPage />, {}, ["/api/cas/exams?"]);
    expect(waiting).toContain("Preparing report cards...");
    expect(waiting).not.toContain("No students in");
    const none = page([], []);
    expect(none).toContain("No exam yet");
    expect(none).not.toContain("No students in");
    expect(page([])).toContain("No students in Grade 1 for 2083");
  });

  it("shows the GPA as a number, also on a card published with a letter", () => {
    const html = page([student("PUBLISHED", [maths], { overallGrade: "B+" })]);
    expect(html).toContain("GPA 3.60");
    expect(html).not.toContain("B+");
  });

  it("names the subjects that need credit hours before publishing", () => {
    const html = page([student("PREVIEW", [maths, computer])]);
    expect(html).toContain("No credit hours yet: Computer.");
    expect(html).toContain(SUBJECTS_LINK);
  });

  it("doesn't ask for them when the subject isn't counted, isn't in this exam or is already published", () => {
    expect(page([student("PREVIEW", [maths, { ...computer, countsInGpa: false }])])).not.toContain("No credit hours yet");
    expect(page([student("PREVIEW", [maths, { ...computer, outcomeCount: 0 }])])).not.toContain("No credit hours yet");
    expect(page([student("PUBLISHED", [maths, computer])])).not.toContain("No credit hours yet");
  });

  it("explains an NG subject in the calculation instead of an empty table", () => {
    const missed = { ...maths, titleEn: "Nepali", assessedCount: 0, achievement: null, grade: "NG", gradePoint: null, notAttempted: true, themes: [{ key: "T1", titleEn: "My school", outcomeCount: 6, assessments: 0, scores: [] }] };
    const html = text(renderToStaticMarkup(<StudentBreakdown snapshot={{ subjects: [missed], gpa: null }} name="Ram Rai" t={t} />));
    expect(html).toContain("Didn't attempt: NG");
    expect(html).not.toContain("Not assessed yet");
  });
});

describe("Internal Exam results", () => {
  const line = (id, titleEn, creditHours, over) => ({ id, titleEn, creditHours, countsInGpa: true, entered: true, fullMarks: 50, obtained: 40, percent: 80, grade: "A", gradePoint: 3.6, ...over });
  const page = (subjects, exam = {}) => draw(<InternalResultsPage />, {
    "/api/cas/internal-exams/cards?": [{ _id: "c1", snapshot: { student: { name: "Ram Rai" }, subjects, gpa: 3.6 } }],
    "/api/cas/internal-exams?": { exams: [{ id: "x1", name: "First Terminal", grade: "Grade 1", published: false, ...exam }], subjects: [] },
  });

  it("publishes on the Publish results page only, opened on this exam", () => {
    for (const published of [false, true]) {
      const html = page([line("mat", "Mathematics", 5)], { published });
      expect(linkTo(html, "Publish results")).toBe("/school/internal-exam/exams/publish?exam=x1");
      expect(buttonsOf(html).filter((name) => /publish/i.test(name))).toEqual([]);
    }
  });

  it("says which counted subject still needs credit hours", () => {
    const html = page([line("mat", "Mathematics", 5), line("com", "Computer", null)]);
    expect(html).toContain("No credit hours yet: Computer.");
    expect(html).toContain(SUBJECTS_LINK);
  });

  it("asks for none when no subject has credit hours, or the odd one isn't counted", () => {
    for (const subjects of [
      [line("mat", "Mathematics", null), line("com", "Computer", null)],
      [line("mat", "Mathematics", 5), line("com", "Computer", null, { countsInGpa: false })],
    ]) {
      expect(page(subjects)).not.toContain("No credit hours yet");
    }
  });

  it("says nothing about credit hours once the results are published", () => {
    const html = page([line("mat", "Mathematics", 5), line("com", "Computer", null)], { published: true });
    expect(html).not.toContain("No credit hours yet");
  });
});

describe("Manage Exams", () => {
  const cas = (exam, published = 0) => draw(<ManageExamsPage />, {
    "/api/cas/exams?": { exams: [{ id: "e1", name: "First Terminal", status: "ACTIVE", issueDate: "2083/09/10", academicYear: "y1", ...exam }], assignments: [] },
    "/api/cas/results/exam-publishing?": { students: 20, exams: published ? [{ exam: "e1", published }] : [] },
  });
  const internal = (exam) => draw(<InternalExamsPage />, {
    "/api/cas/internal-exams?": { exams: [{ id: "x1", name: "First Terminal", grade: "Grade 1", published: false, ...exam }], subjects: [] },
  });
  const publishingButtons = (html) => buttonsOf(html).filter((name) => /publish/i.test(name));

  it("leads to one Publish results page for the exam, for every grade", () => {
    for (const html of [cas(), cas({}, 20)]) {
      expect(linkTo(html, "Publish results")).toBe("/school/cas/exams/publish?exam=e1");
      expect(publishingButtons(html)).toEqual([]);
    }
    for (const html of [internal(), internal({ published: true })]) {
      expect(linkTo(html, "Publish results")).toBe("/school/internal-exam/exams/publish?exam=x1");
      expect(publishingButtons(html)).toEqual([]);
    }
  });

  it("still says how far the chosen grade is", () => {
    expect(cas()).toContain("Not published for Grade 1");
    expect(cas({}, 20)).toContain("Published for Grade 1 · marks locked");
    expect(internal({ published: true })).toContain("Published · marks locked");
  });

  it("doesn't publish an archived exam", () => {
    expect(linkTo(cas({ status: "ARCHIVED" }), "Publish results")).toBeUndefined();
  });

  it("opens each exam's own page", () => {
    expect([CasPublishRoute().props.kind, InternalPublishRoute().props.kind]).toEqual(["CAS", "INTERNAL"]);
  });
});
