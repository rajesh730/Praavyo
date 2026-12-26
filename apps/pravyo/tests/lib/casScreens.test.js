// The CAS screens on a phone: each exam, theme and student is a short row, and
// what is done rarely stands behind one button.
import { useCas } from "@pravyo/cas/components/layout/CasLayout";
import { useCasMutation, useCasQuery } from "@pravyo/cas/lib/client/useCas";
import useIsPhone from "@pravyo/ui/useIsPhone";
import { clearRememberedState } from "@pravyo/ui/rememberedState";
import ManageExamsPage from "@pravyo/cas/components/exams/ManageExamsPage";
import AssessmentPage from "@pravyo/cas/components/assessment/AssessmentPage";
import StudentProgressPage from "@pravyo/cas/components/assessment/StudentProgressPage";
import ScoreRows from "@pravyo/cas/components/assessment/ScoreRows";
import CurriculumThemeTable, { CurriculumOutcomes } from "@pravyo/cas/components/curriculum/CurriculumThemeTable";
import DefaultThemesPanel from "@pravyo/cas/components/curriculum/DefaultThemesPanel";
import CurriculumPage from "@/app/school/cas/curriculum/page";
import ExamsPage from "@/app/school/exams/page";
import { actions, buttonOf, draw, en, linkTo, ne, words } from "../helpers/drawnScreen";

jest.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(""), usePathname: () => "/", useRouter: () => ({}) }));
jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: jest.fn(() => true) }));
jest.mock("@pravyo/cas/components/layout/CasLayout", () => ({ useCas: jest.fn() }));
jest.mock("@pravyo/cas/lib/client/useCas", () => ({ useCasQuery: jest.fn(), useCasMutation: jest.fn(), casFetch: jest.fn(), invalidateCasQueryCache: jest.fn() }));
jest.mock("@/components/layout/DashboardLayout", () => ({ __esModule: true, default: ({ children }) => children }));

const outcome = (id, themeKey, titleEn) => ({ id, themeKey, titleEn, titleNe: `${titleEn} ने`, assessmentAspect: "Listening", assessmentTool: "Observation" });
const ENGLISH = {
  id: "eng", code: "ENG", titleEn: "English", titleNe: "अङ्ग्रेजी", creditHours: 4,
  themes: [
    { key: "a", titleEn: "Alphabet", titleNe: "वर्णमाला", sequence: 1, workingHours: 60, outcomeCount: 2 },
    { key: "f", titleEn: "Me and My Family", titleNe: "म र मेरो परिवार", sequence: 2, outcomeCount: 1 },
  ],
  outcomes: [outcome("o1", "a", "Identify sounds"), outcome("o2", "a", "Read letters"), outcome("o3", "f", "Name the family")],
};
const exam = (id, name, more = {}) => ({ id, name, status: "ACTIVE", issueDate: "2083/07/15", academicYear: "y1", ...more });

let answers;
let person;
beforeEach(() => {
  clearRememberedState();
  useIsPhone.mockReturnValue(true);
  answers = {};
  person = {
    school: { grades: ["Grade 1"], gradeSections: {} }, years: [{ id: "y1", label: "2083", status: "ACTIVE" }], academicYear: { id: "y1", label: "2083" },
    setYearId: jest.fn(), actor: { role: "SCHOOL_ADMIN", calendar: "BS" }, api: { audience: "school", cas: (path) => `/api/cas${path}` },
  };
  useCasMutation.mockReturnValue({ run: jest.fn(), pending: false, error: "", success: "", setError: jest.fn(), setSuccess: jest.fn() });
  useCasQuery.mockImplementation((path) => {
    const key = path && Object.keys(answers).find((start) => path.startsWith(start));
    return { data: key ? answers[key] : null, loading: false, error: "", reload: jest.fn(), setData: jest.fn() };
  });
});
const show = (element, t = en) => {
  useCas.mockReturnValue({ ...person, t, lang: t === ne ? "ne" : "en" });
  return draw(element);
};

describe("Manage Exams", () => {
  const page = ({ exams, published = [], t = en }) => {
    answers = {
      "/api/cas/curriculum": [ENGLISH],
      "/api/cas/exams": { exams, assignments: ENGLISH.themes.map((theme) => ({ exam: "e1", grade: "Grade 1", subject: "eng", themeKey: theme.key })) },
      "/api/cas/exam-teachers": { teachers: [], assignments: [] },
      "/api/cas/results/exam-publishing": { students: 10, exams: published },
    };
    return show(<ManageExamsPage />, t);
  };

  it("gives each exam its two main buttons, and the rest behind one", () => {
    const html = page({ exams: [exam("e1", "First Terminal")] });
    expect(actions(html)).toEqual(expect.arrayContaining(["Create exam", "Publish results", "Themes and teachers"]));
    for (const rare of ["Edit", "Delete", "Set as current exam"]) expect(actions(html)).not.toContain(rare);
    expect(html).toContain('aria-label="Options for First Terminal"');
    expect(linkTo(html, "Publish results")).toBe("/school/cas/exams/publish?exam=e1");
  });

  it("says the facts in one line, without listing every theme", () => {
    const text = words(page({ exams: [exam("e1", "First Terminal"), exam("e2", "Second Terminal")] }));
    expect(text).toContain("2 themes in Grade 1 · Issue date Kartik 15, 2083");
    expect(text).toContain("No themes in Grade 1 yet · Issue date Kartik 15, 2083");
    expect(text).not.toMatch(/Alphabet|Assigned in|Not published/);
  });

  it("warns about a missing issue date, because results cannot go out without it", () => {
    expect(words(page({ exams: [exam("e1", "First Terminal", { issueDate: "" })] }))).toContain("No issue date yet");
  });

  it("shows what is published, and how many new students are not", () => {
    const exams = [exam("e1", "First Terminal")];
    expect(words(page({ exams, published: [{ exam: "e1", published: 10 }] }))).toContain("Published, marks locked");
    expect(words(page({ exams, published: [{ exam: "e1", published: 8 }] }))).toContain("2 new students to publish");
  });

  it("explains the current exam only while there is none", () => {
    expect(words(page({ exams: [exam("e1", "First Terminal")] }))).toContain("No current exam yet");
    const chosen = words(page({ exams: [exam("e1", "First Terminal", { isCurrent: true })] }));
    expect(chosen).toContain("Current exam");
    expect(chosen).not.toContain("No current exam yet");
  });

  it("has Nepali for all of it", () => {
    expect(() => page({ exams: [exam("e1", "First Terminal", { isCurrent: true }), exam("e2", "Old", { status: "ARCHIVED", issueDate: "" })], published: [{ exam: "e1", published: 8 }], t: ne })).not.toThrow();
  });
});

describe("Assessment", () => {
  const page = () => { answers = { "/api/cas/exams": { exams: [exam("e1", "First Terminal")] }, "/api/cas/curriculum": [ENGLISH] }; return show(<AssessmentPage />); };

  it("asks for a section only where the grade has sections", () => {
    expect(words(page())).not.toMatch(/section/i);
  });

  it("asks in words that fit a small box", () => {
    const placeholders = [...page().matchAll(/<option value=""[^>]*>([^<]*)</g)].map(([, text]) => text);
    expect(placeholders).toEqual(["Choose", "Choose", "Choose"]);
  });

  it("shows the day of a score in the reader's calendar, on a phone and on a computer", () => {
    const rows = (
      <ScoreRows
        rows={[{ outcome: "o1", serial: 1, titleEn: "Identify sounds", titleNe: "ध्वनि चिन्ने", assessmentAreas: [], tools: [] }]}
        draft={{ o1: { regularLevel: 3, regularDate: "2026-12-20", remedialLevel: null, remedialDate: "" } }}
        year={{ startDate: "2026-04-14" }} today="2026-12-24" onScore={() => {}}
      />
    );
    for (const phone of [true, false]) {
      useIsPhone.mockReturnValue(phone);
      const html = show(rows);
      expect(words(html)).toContain("Poush 5, 2083");
      expect(html).not.toMatch(/2026-12-20|type="date"/);
    }
  });

  it("does not repeat the boxes above in the empty space", () => {
    expect(words(page())).not.toMatch(/Each student has a separate record|Choose the grade, subject, theme and student/);
  });
});

describe("Student Progress", () => {
  const row = (serial, more = {}) => ({ outcome: `o${serial}`, serial, titleEn: `Outcome ${serial}`, regularLevel: 4, regularDate: "2026-08-25", acceptedLevel: 4, ...more });
  const progress = {
    student: { name: "Asha", rollNumber: 1 }, grade: "Grade 1", year: { label: "2083" }, subject: { titleEn: "English", titleNe: "अङ्ग्रेजी", creditHours: 4 },
    totals: { obtained: 11, assessedCount: 3, outcomeCount: 4 },
    themes: [{
      key: "a", sequence: 1, titleEn: "Alphabet", assessedCount: 3, outcomeCount: 4, workingHours: 60, pendingReassessment: 0, totals: { obtained: 11, complete: false },
      rows: [row(1), row(2, { regularLevel: 1, remedialLevel: 3, acceptedLevel: 3 }), row(3), row(4, { regularLevel: null, acceptedLevel: null })],
    }],
  };
  const page = () => {
    answers = {
      "/api/cas/progress/options": { grade: "Grade 1", grades: ["Grade 1"], subjects: [{ id: "eng", titleEn: "English", titleNe: "अङ्ग्रेजी" }], students: [{ id: "s1", name: "Asha", rollNumber: 1 }] },
      "/api/cas/progress?": progress,
    };
    return show(<StudentProgressPage />);
  };

  it("shows the result first, then each theme once, in one row", () => {
    const text = words(page());
    expect(text).toMatch(/91\.67% .*A\+/);
    expect(text).toContain("3 of 4 outcomes assessed");
    expect(text.match(/Alphabet/g)).toHaveLength(1);
    expect(text).toContain("11/12");
  });

  it("shows what is written only in Nepali, also the assessment areas on a computer", () => {
    useIsPhone.mockReturnValue(false);
    const [theme] = progress.themes;
    const nepali = row(1, { titleEn: "", titleNe: "ध्वनि चिन्न", assessmentAspect: "", assessmentAspectNe: "श्रुतिकथन\nश्रुतिवर्णन" });
    const kept = progress.themes;
    progress.themes = [{ ...theme, titleEn: "", titleNe: "म र मेरो परिवार", rows: [nepali, row(2, { assessmentAspect: "Listening", assessmentAspectNe: "सुनाइ" })] }];
    const text = words(page());
    progress.themes = kept;
    for (const shown of ["म र मेरो परिवार", "ध्वनि चिन्न", "श्रुतिकथन, श्रुतिवर्णन", "Listening"]) expect(text).toContain(shown);
    expect(text).not.toContain("सुनाइ");
  });

  it("does not teach the formula on every visit", () => {
    expect(words(page())).not.toMatch(/Full marks =|Sum of all|working hours|Obtained marks calculation/);
  });

  it("lists the outcomes of a theme as lines, not as a card for every cell", () => {
    const html = page();
    expect(html).not.toContain("<table");
    expect(words(html)).toMatch(/2\. Outcome 2 .*Extra support/);
    expect(words(html)).toMatch(/4\. Outcome 4 Not assessed/);
    // In the reader's calendar, not as the computer stores it.
    expect(words(html)).toContain("Bhadra 9, 2083");
    expect(html).not.toContain("2026-08-25");
  });

  it("keeps the calculation on a computer", () => {
    useIsPhone.mockReturnValue(false);
    expect(page()).toContain("<table");
  });
});

describe("Curriculum", () => {
  const page = (t = en) => { answers = { "/api/cas/curriculum": [ENGLISH] }; return show(<CurriculumPage />, t); };
  const theme = (props = {}) => show(
    <CurriculumThemeTable subject={ENGLISH} theme={ENGLISH.themes[0]} rows={ENGLISH.outcomes.slice(0, 2)} canEdit pending={false} t={en} onSave={() => {}} onDeleteTheme={() => {}} {...props} />,
  );

  it("starts with the subject, not with a way to another screen", () => {
    const html = page();
    expect(words(html)).not.toContain("Manage Exams");
    expect(words(html)).toContain("2 themes · 3 outcomes · 4 credit hours");
  });

  it("keeps what is done rarely behind one button", () => {
    const html = page();
    expect(actions(html)).toContain("Add theme");
    for (const rare of ["Add subject", "Edit subject", "Delete subject", "Delete theme", "Edit"]) expect(actions(html)).not.toContain(rare);
    for (const thing of ["English", "Alphabet", "Me and My Family"]) expect(html).toContain(`aria-label="Options for ${thing}"`);
  });

  it("shows the themes as a list, closed until one is opened", () => {
    const html = page();
    expect(words(html)).toMatch(/Theme 1 : Alphabet 2 outcomes · 60 working hours/);
    expect(words(html)).toMatch(/Theme 2 : Me and My Family 1 outcome(?!s)/);
    expect(words(html)).not.toContain("Identify sounds");
    expect(html).not.toContain("<table");
  });

  it("names the areas and tools of an outcome in one short line each", () => {
    const text = words(show(<CurriculumOutcomes rows={ENGLISH.outcomes.slice(0, 2)} lang="en" />));
    expect(text).toBe("1. Identify sounds Listening Tools: Observation 2. Read letters Listening Tools: Observation");
  });

  it("is edited in boxes under each other on a phone, and in the book on a computer", () => {
    const phone = theme({ startEditing: true });
    expect(phone).not.toContain("<table");
    expect(phone.match(/<textarea/g)).toHaveLength(4);
    expect(buttonOf(phone, "Save changes")).toBeTruthy();
    expect(phone).toContain("Delete row 2");
    useIsPhone.mockReturnValue(false);
    expect(theme({ startEditing: true })).toContain("<table");
  });

  it("says how many default themes are new once, beside the title", () => {
    const line = (key, status) => ({ key, titleEn: key, titleNe: key, status, outcomeCount: 3 });
    answers = { "/api/cas/library": { linked: { titleEn: "English" }, themes: [line("a", "UP_TO_DATE"), line("b", "NOT_ADDED"), line("c", "NOT_ADDED")] } };
    const text = words(show(<DefaultThemesPanel subjectId="eng" t={en} />));
    expect(text.match(/2 new/g)).toHaveLength(1);
    expect(text).toContain("1 added");
  });

  it("has Nepali for all of it", () => {
    expect(() => page(ne)).not.toThrow();
  });
});

it("opens an exam area by its name and grades, said once", () => {
  const text = words(draw(<ExamsPage />));
  expect(text.match(/Grades 1–5/g)).toHaveLength(1);
  expect(text.match(/Grades 1–10/g)).toHaveLength(1);
});
