// Report cards on a phone: what can be done with a card is one short row, and a
// long list of cards does not have to be scrolled through.
import { useCas } from "@pravyo/cas/components/layout/CasLayout";
import { useCasQuery } from "@pravyo/cas/lib/client/useCas";
import useIsPhone from "@pravyo/ui/useIsPhone";
import { clearRememberedState } from "@pravyo/ui/rememberedState";
import PublishedResultsPage from "@pravyo/cas/components/result/PublishedResultsPage";
import StudentResultPage, { StudentBreakdown } from "@pravyo/cas/components/result/StudentResultPage";
import InternalPublishedResultsPage from "@pravyo/cas/components/internal-exam/InternalPublishedResultsPage";
import Report from "@/components/cas/Report";
import { createTranslator } from "@/lib/parents/parentI18n";
import { actions, buttonOf, draw, en, linkTo, ne, words } from "../helpers/drawnScreen";

jest.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(""), usePathname: () => "/" }));
jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: jest.fn(() => false) }));
jest.mock("@pravyo/cas/components/layout/CasLayout", () => ({ useCas: jest.fn() }));
jest.mock("@pravyo/cas/lib/client/useCas", () => ({ useCasQuery: jest.fn(), useCasMutation: jest.fn(), casFetch: jest.fn(), invalidateCasQueryCache: jest.fn() }));
jest.mock("@pravyo/cas/components/report/ReportCard", () => ({ __esModule: true, default: () => "[card]", DEFAULT_REPORT_FORMAT: "CLASSIC" }));
jest.mock("@pravyo/cas/components/report/InternalExamReport", () => ({ __esModule: true, default: () => "[card]" }));

function show(answers, t = en, gradeSections = []) {
  clearRememberedState();
  useCas.mockReturnValue({
    school: { grades: ["Grade 1"], gradeSections }, years: [{ id: "y1", label: "2083", status: "ACTIVE" }], academicYear: { id: "y1", label: "2083" }, setYearId: jest.fn(),
    actor: { role: "SCHOOL_ADMIN", calendar: "BS" }, lang: t === ne ? "ne" : "en", t,
  });
  useCasQuery.mockImplementation((path) => {
    const key = path && Object.keys(answers).find((start) => path.startsWith(start));
    return { data: key ? answers[key] : null, loading: false, error: "" };
  });
}
const many = (count, make) => Array.from({ length: count }, (_, at) => make(at + 1));

describe.each([
  ["CAS", PublishedResultsPage, "/api/cas/reports?", (at) => ({ id: `r${at}`, exam: "x1", snapshot: { student: { name: `Student ${at}`, rollNumber: at } } })],
  ["Internal Exam", InternalPublishedResultsPage, "/api/cas/internal-exams/published?", (at) => ({ id: `r${at}`, snapshot: { student: { name: `Student ${at}`, rollNumber: at }, examTitle: "First Terminal" } })],
])("published cards: %s", (name, Page, path, make) => {
  const page = (count, t) => {
    show({ [path]: many(count, make) }, t);
    return draw(<Page />);
  };

  it("offers all of them at once, then the three things for each card", () => {
    const html = page(2);
    expect(actions(html)).toEqual(expect.arrayContaining(["Print (2)", "Download (2)"]));
    expect(actions(html).filter((action) => action === "Correct")).toHaveLength(2);
    expect(actions(html).filter((action) => action === "Print")).toHaveLength(2);
    expect(actions(html).filter((action) => action === "Download")).toHaveLength(2);
    expect(linkTo(html, "Correct")).toMatch(/r1/);
    expect(words(html)).not.toMatch(/Showing 2/);
  });

  it("draws the first ten, and the rest on request; printing still takes them all", () => {
    const html = page(14);
    expect(html.match(/\[card\]/g)).toHaveLength(10);
    expect(buttonOf(html, "Show 4 more")).toBeDefined();
    expect(linkTo(html, "Print (14)")).toMatch(/r1%2C.*r14.*print=1/);
  });

  it("speaks Nepali when the school does", () => {
    expect(words(page(12, ne))).not.toMatch(/Published Results|Correct|Academic year|Show 2 more/);
  });
});

describe("a grade's results", () => {
  const student = (id, over) => ({ id, name: `Student ${id}`, rollNumber: 1, status: "PREVIEW", fullyAssessed: true, coverage: 100, report: { snapshot: { subjects: [], gpa: 3.6 } }, ...over });
  const page = (students, t, gradeSections) => {
    show({
      "/api/cas/exams?": { exams: [{ id: "x1", name: "First Terminal", isCurrent: true }], assignments: [{ id: "a1", exam: "x1", subject: "mat", themeKey: "T1" }] },
      "/api/cas/curriculum?": [{ id: "mat", titleEn: "Mathematics", titleNe: "गणित", themes: [{ key: "T1", sequence: 1, titleEn: "Numbers", titleNe: "सङ्ख्या" }] }],
      "/api/cas/results/cards?": { students },
    }, t, gradeSections);
    return draw(<StudentResultPage />);
  };
  afterEach(() => useIsPhone.mockReturnValue(false));

  it("offers only the kinds that are there", () => {
    const some = page([student("s1"), student("s2", { status: "PUBLISHED" })]);
    expect(actions(some)).toEqual(expect.arrayContaining(["All 2", "Published 1", "Not published 1"]));
    expect(words(some)).not.toMatch(/Not assessed/);
    expect(actions(page([student("s1"), student("s2")])).filter((action) => /^(All|Not published|Published)\b/.test(action))).toEqual([]);
  });

  it("asks for a section only where the grade has sections", () => {
    expect(words(page([student("s1")]))).not.toMatch(/section/i);
    expect(words(page([student("s1")], en, [{ grade: "Grade 1", sections: ["A", "B"] }]))).toContain("All sections");
  });

  it("has four named buttons for a student on a computer", () => {
    expect(actions(page([student("s1")]))).toEqual(expect.arrayContaining(["Report card", "Calculation", "Print", "Download"]));
  });

  it("has one named button on a phone, and the rest behind More", () => {
    useIsPhone.mockReturnValue(true);
    const html = page([student("s1")]);
    expect(actions(html)).toContain("Report card");
    expect(actions(html)).not.toEqual(expect.arrayContaining(["Calculation"]));
    expect(html).toContain('aria-label="More for Student s1"');
  });
});

describe("how a result was worked out", () => {
  const theme = (titleEn, titleNe, obtained, fullMarks, grade) => ({ key: titleEn, titleEn, titleNe, assessments: fullMarks / 4, outcomeCount: fullMarks / 4, scores: [4], obtained, fullMarks, percent: (obtained / fullMarks) * 100, grade });
  const subject = (titleEn, titleNe, creditHours, themes, over) => {
    const obtained = themes.reduce((sum, item) => sum + item.obtained, 0), fullMarks = themes.reduce((sum, item) => sum + item.fullMarks, 0);
    return { subjectId: titleEn, titleEn, titleNe, creditHours, countsInGpa: true, assessedCount: fullMarks / 4, outcomeCount: fullMarks / 4, obtained, fullMarks, achievement: (obtained / fullMarks) * 100, themes, ...over };
  };
  const english = subject("English", "अङ्ग्रेजी", 5, [theme("Alphabet", "वर्णमाला", 91, 96, "A+"), theme("My Family", "मेरो परिवार", 69, 72, "A+")], { grade: "A+", gradePoint: 4, weightedGradePoint: 20 });
  const maths = subject("Mathematics", "गणित", 4, [theme("Numbers", "सङ्ख्या", 33, 40, "A")], { grade: "A", gradePoint: 3.6, weightedGradePoint: 14.4 });
  const missed = subject("Nepali", "नेपाली", 5, [theme("My School", "मेरो विद्यालय", 0, 40, "")], { assessedCount: 0, achievement: null, grade: "NG", gradePoint: null, weightedGradePoint: null, notAttempted: true });
  const computer = subject("Computer", "कम्प्युटर", null, [theme("Mouse", "माउस", 30, 40, "B+")], { countsInGpa: false, grade: "B+", gradePoint: 3.2, weightedGradePoint: null });
  const whole = { subjects: [english, maths], gpa: 3.82, totalCreditHours: 9, totalWeightedGradePoints: 34.4 };
  const work = (snapshot, { isPhone = true, t = en } = {}) => draw(<StudentBreakdown snapshot={snapshot} t={t} isPhone={isPhone} />);

  it("is one line for each theme on a phone, then the GPA as one sum", () => {
    const html = work(whole);
    expect(html).not.toContain("<table");
    expect(words(html)).toBe([
      "English A+ · 4.0", "Alphabet 91 / 96 · A+", "My Family 69 / 72 · A+", "Total 160 / 168 = 95.24%",
      "Mathematics A · 3.6", "Numbers 33 / 40 = 82.50%",
      "GPA 3.82", "English 4.0 × 5 = 20.0", "Mathematics 3.6 × 4 = 14.4", "Total 34.4 ÷ 9 = 3.82",
    ].join(" "));
  });

  it("says why there is no GPA yet", () => {
    const text = words(work({ ...whole, subjects: [english, missed], gpa: null }));
    expect(text).toContain("Nepali NG Didn't attempt");
    expect(text).toMatch(/GPA - English 4\.0 × 5 = 20\.0 Nepali NG$/);
  });

  it("names a subject that is left out of the GPA", () => {
    expect(words(work({ ...whole, subjects: [english, maths, computer] }))).toMatch(/Mathematics 3\.6 × 4 = 14\.4 Computer Not counted Total 34\.4 ÷ 9 = 3\.82$/);
  });

  it("does not explain formulas that the tables on a computer already show", () => {
    const html = work(whole, { isPhone: false });
    expect(html).toContain("91 / (24x4) x 100 = 94.79%");
    expect(words(html)).not.toMatch(/Full marks = |Sum of all achievement/);
  });

  it("has Nepali for all of it", () => {
    for (const isPhone of [true, false]) expect(words(work({ ...whole, subjects: [english, maths, missed, computer] }, { isPhone, t: ne })).replace(/GPA|NG|[AB]\+?|x/g, "")).not.toMatch(/[A-Za-z]/);
  });
});

describe("the card a student or a parent reads", () => {
  const report = { kind: "CAS", snapshot: { student: { name: "Asha Rai" }, examTitle: "First Terminal", subjects: [] } };

  it("has the download and the other language in one row, and the rest behind More", () => {
    const html = draw(<Report report={report} />);
    expect(actions(html)).toEqual(["Download PDF", "नेपाली", ""]);
    expect(html).toContain('aria-label="More"');
  });

  it("speaks the parent's language", () => {
    const html = draw(<Report report={report} t={createTranslator("ne")} />);
    expect(actions(html)).toEqual(["PDF डाउनलोड", "English", ""]);
    expect(html).not.toContain('aria-label="More"');
  });
});
