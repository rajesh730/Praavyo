// The internal exam on a phone: one line for each student, each exam a short
// row, and nothing to choose where there is nothing to choose between.
import { useCas } from "@pravyo/cas/components/layout/CasLayout";
import { useCasMutation, useCasQuery } from "@pravyo/cas/lib/client/useCas";
import useIsPhone from "@pravyo/ui/useIsPhone";
import { clearRememberedState } from "@pravyo/ui/rememberedState";
import { OptionsList } from "@pravyo/ui/optionsMenu";
import StudentRecordsTable from "@pravyo/cas/components/assessment/StudentRecordsTable";
import InternalExamsPage from "@pravyo/cas/components/internal-exam/InternalExamsPage";
import InternalActivitiesConfiguration from "@pravyo/cas/components/internal-exam/InternalActivitiesConfiguration";
import InternalAssessmentConfiguration from "@pravyo/cas/components/internal-exam/InternalAssessmentConfiguration";
import InternalGradingScale from "@pravyo/cas/components/internal-exam/InternalGradingScale";
import { SaveOrUndo } from "@pravyo/cas/components/internal-exam/MarkLines";
import InternalMarkEntryPage from "@pravyo/cas/components/internal-exam/InternalMarkEntryPage";
import InternalRecordsPage from "@pravyo/cas/components/internal-exam/InternalRecordsPage";
import InternalPublishedResultsPage from "@pravyo/cas/components/internal-exam/InternalPublishedResultsPage";
import PublishedResultsPage from "@pravyo/cas/components/result/PublishedResultsPage";
import { actions, buttonOf, draw, en, linkTo, ne, words } from "../helpers/drawnScreen";

jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: jest.fn(() => true) }));
jest.mock("@pravyo/cas/components/layout/CasLayout", () => ({ useCas: jest.fn() }));
jest.mock("@pravyo/cas/lib/client/useCas", () => ({ useCasQuery: jest.fn(), useCasMutation: jest.fn(), casFetch: jest.fn() }));

let answers;
let school;
beforeEach(() => {
  clearRememberedState();
  useIsPhone.mockReturnValue(true);
  answers = {};
  school = { grades: ["Grade 1"], gradeSections: [] };
  useCasMutation.mockReturnValue({ run: jest.fn(), pending: false, error: "", success: "", setError: jest.fn(), setSuccess: jest.fn() });
  useCasQuery.mockImplementation((path) => {
    const key = path && Object.keys(answers).find((start) => path.startsWith(start));
    return { data: key ? answers[key] : null, loading: false, error: "", reload: jest.fn(), setData: jest.fn() };
  });
});
const show = (element, t = en) => {
  const year = { id: "y1", label: "2083" };
  useCas.mockReturnValue({
    school, years: [year], academicYear: year, setYearId: jest.fn(), t, lang: t === ne ? "ne" : "en",
    actor: { role: "SCHOOL_ADMIN", calendar: "BS" },
    api: { audience: "school", cas: (path) => `/api/cas${path}`, internal: (path = "") => `/api/cas/internal-exams${path}` },
  });
  return draw(element);
};
const inputs = (html) => (html.match(/<input/g) || []).length;

const person = (id, name, rollNumber, more = {}) => ({ student: { id, name, rollNumber }, revision: 0, attendance: {}, activityMarks: {}, locked: false, ...more });
const RECORDS = {
  canRecord: true, exam: { id: "x1", name: "Second Terminal" }, section: "",
  activities: [{ id: "discipline", name: "Discipline", fullMarks: 10 }, { id: "homeWork", name: "Home Work", fullMarks: 5 }],
  students: [
    person("s1", "Aarav Adhikari", 1, { attendance: { workingDays: 112, presentDays: 110 }, activityMarks: { discipline: 9 } }),
    person("s2", "Sanvi Thapa", 2),
  ],
};
const records = (mode, more = {}, t = en) => show(<StudentRecordsTable mode={mode} table={{ ...RECORDS, ...more }} onSaved={() => {}} t={t} />, t);

describe("Attendance", () => {
  it("has one line for each student, with the rest worked out beside the name", () => {
    const html = records("attendance");
    expect(html).not.toContain("<table");
    expect(inputs(html)).toBe(3); // the working days, and one box for each student
    expect(words(html)).toMatch(/1 Aarav Adhikari 2 absent · 98%/);
    expect(words(html)).toMatch(/2 Sanvi Thapa$|2 Sanvi Thapa (?!0|-)/);
  });

  it("keeps Save in reach, with how much is not saved yet", () => {
    const html = records("attendance");
    expect(html).toContain("action-bar");
    expect(buttonOf(html, "Save").disabled).toBe(true);
    expect(words(html)).toContain("No changes");
    // The screen's tab and filters already say which exam and what this is.
    expect(words(html)).not.toMatch(/Enter the working days once for the class|Attendance - /);
  });

  it("is read only, and says why, once the results are published", () => {
    const html = records("attendance", { students: RECORDS.students.map((row) => ({ ...row, locked: true })) });
    expect(words(html)).toContain("Locked: these results are published.");
    expect(html).not.toContain("action-bar");
  });

  it("stays a table on a computer", () => {
    useIsPhone.mockReturnValue(false);
    expect(records("attendance")).toContain("<table");
    expect(records("activities")).toContain("<table");
  });
});

describe("Extra activities", () => {
  it("asks for one activity at a time, so a student is one line", () => {
    const html = records("activities");
    expect(html).not.toContain("<table");
    expect(inputs(html)).toBe(2);
    expect(html).toContain("Discipline");
    expect(words(html)).toContain("Out of 10");
    expect(html).toContain('value="9"');
  });

  it("has Nepali for all of it", () => {
    expect(() => [records("attendance", {}, ne), records("activities", {}, ne)]).not.toThrow();
  });
});

describe("Manage Exams", () => {
  const page = (exam = {}, t = en) => {
    answers = { "/api/cas/internal-exams?": { exams: [{ id: "x1", name: "First Terminal", issueDate: "2083/05/20", grade: "Grade 1", published: false, ...exam }], subjects: [] } };
    return show(<InternalExamsPage />, t);
  };

  it("shows each exam as a name, its issue date and two buttons", () => {
    const html = page();
    expect(actions(html)).toEqual(expect.arrayContaining(["Create exam", "Publish results", "Teachers"]));
    for (const rare of ["Mark entry", "Enter marks", "Edit", "Delete"]) expect(actions(html)).not.toContain(rare);
    expect(html).toContain('aria-label="Options for First Terminal"');
    expect(words(html)).toContain("Issue date Bhadra 20, 2083");
    expect(words(html)).not.toMatch(/School-wide assessment structure|Not published|Each exam covers every grade|Grade 1 exams/);
  });

  it("says when the results are out", () => {
    expect(words(page({ published: true }))).toContain("Published, marks locked");
  });

  it("offers the current structure only to an exam that is still on an old one", () => {
    expect(actions(page())).not.toContain("Use the current one");
    expect(words(page({ oldSplit: true }))).toContain("Marks were entered on the earlier full marks.");
    expect(actions(page({ oldSplit: true }))).toContain("Use the current one");
    expect(actions(page({ pinned: true, published: true }))).not.toContain("Use the current one");
  });

  it("has Nepali for all of it", () => {
    expect(() => [page({}, ne), page({ oldSplit: true }, ne), page({ published: true }, ne)]).not.toThrow();
  });
});

describe("An option that opens another screen", () => {
  it("is a link, so it can be opened like one", () => {
    const html = draw(<OptionsList options={[{ label: "Enter marks", href: "/school/internal-exam/marks" }]} />);
    expect(linkTo(html, "Enter marks")).toBe("/school/internal-exam/marks");
  });
});

describe("Mark Entry", () => {
  const TH = { key: "TH", part: "theory", label: "TH", fullMarks: 50 };
  const subject = (id, titleEn) => ({ id, titleEn, titleNe: titleEn, canEdit: true, entered: 0, expected: 2, columns: [TH] });
  const page = (marks, subjects = [subject("eng", "English")]) => {
    answers = {
      "/api/cas/internal-exams/sheet?": { exam: { id: "x1", published: false }, subjects, marks, students: [{ id: "s1", name: "Aarav", rollNumber: 1, takes: subjects.map(({ id }) => id) }, { id: "s2", name: "Sanvi", rollNumber: 2, takes: subjects.map(({ id }) => id) }] },
      "/api/cas/internal-exams?": { exams: [{ id: "x1", name: "First Terminal", published: false }], subjects: [] },
    };
    return show(<InternalMarkEntryPage />);
  };
  const kinds = (html) => actions(html).filter((name) => /^(All|Done|Partly|Not yet)/.test(name));

  it("offers All, Done and Not yet only when there is something to choose between", () => {
    expect(kinds(page({}))).toEqual([]);
    expect(kinds(page({ s1: { eng: { theory: 40 } } }))).toEqual(["All 2", "Done 1", "Not yet 1"]);
  });
});

describe("The Section box", () => {
  const cases = {
    "Attendance": () => { answers = { "/api/cas/internal-exams/records": RECORDS, "/api/cas/internal-exams?": { exams: [{ id: "x1", name: "First Terminal", published: false }] } }; return show(<InternalRecordsPage />); },
    "Published Results (internal)": () => show(<InternalPublishedResultsPage />),
    "Published Results (CAS)": () => show(<PublishedResultsPage />),
  };
  it.each(Object.keys(cases))("is on %s only when the grade has sections", (name) => {
    expect(words(cases[name]())).not.toMatch(/Section|No sections/);
    school = { grades: ["Grade 1"], gradeSections: [{ grade: "Grade 1", sections: ["A", "B"] }] };
    clearRememberedState();
    expect(words(cases[name]())).toContain("Section");
  });

  it("is not the only way to a student: the search says what to type, short enough to read", () => {
    expect(show(<InternalPublishedResultsPage />)).toContain('placeholder="Name or roll"');
    expect(words(show(<PublishedResultsPage />))).toContain("No published results yet");
  });
});

describe("Setting up the internal exam", () => {
  const structure = (theory, fields) => {
    const internal = 100 - theory;
    answers = { "/api/cas/internal-exams/scheme": { scheme: { revision: 1, default: { theoryFullMarks: theory, internalFullMarks: internal, fields } } } };
  };
  const assessment = (t = en) => show(<InternalAssessmentConfiguration />, t);
  const FIELDS = [{ id: "ftest", name: "Class Test", fullMarks: 20 }, { id: "fproject", name: "Project Work", fullMarks: 30 }];

  it("has the full marks and how the internal marks are shared on one screen", () => {
    structure(50, FIELDS);
    const html = assessment();
    expect(html).not.toContain('role="tab"');
    expect(html).not.toContain("<table");
    expect(inputs(html)).toBe(3 + 2 * 2 + 2); // full marks, theory, internal; each field; a new one
    expect(html).toContain('value="Class Test"');
    expect(words(html)).toContain("50 of 50 shared");
  });

  it("asks how to share internal marks only when there are some", () => {
    structure(100, []);
    expect(inputs(assessment())).toBe(3);
  });

  it("has a line for each activity: its name, its full marks and a button to remove it", () => {
    answers = { "/api/cas/internal-exams/activities": { saved: false, revision: 0, fields: [{ id: "discipline", name: "Discipline", fullMarks: 10 }, { id: "eca", name: "ECA", fullMarks: 5 }] } };
    const html = show(<InternalActivitiesConfiguration t={en} />);
    expect(html).not.toContain("<table");
    expect(inputs(html)).toBe(2 * 2 + 2);
    expect(html).toContain('aria-label="Remove Discipline"');
    expect(words(html)).not.toContain("These are the default activities");
  });

  it("offers Save only when something has changed", () => {
    structure(50, FIELDS);
    expect(actions(assessment()).join()).not.toMatch(/Save|Undo/);
    answers = { "/api/cas/internal-exams/activities": { saved: true, revision: 2, fields: [{ id: "eca", name: "ECA", fullMarks: 5 }] } };
    expect(actions(show(<InternalActivitiesConfiguration t={en} />)).join()).not.toMatch(/Save|Undo/);
  });

  it("says beside the faded Save what has to be put right first", () => {
    const html = draw(<SaveOrUndo dirty problem="Share the remaining 3 marks." label="Save structure" t={en} />);
    expect(buttonOf(html, "Save structure").disabled).toBe(true);
    expect(words(html)).toContain("Share the remaining 3 marks.");
    expect(buttonOf(draw(<SaveOrUndo dirty label="Save structure" t={en} />), "Save structure").disabled).toBe(false);
  });

  it("shows the grades once, with the marks out of 50 beside the percentage", () => {
    const html = show(<InternalGradingScale t={en} />);
    expect(html.match(/<table/g)).toHaveLength(1);
    expect(html).not.toMatch(/min-w-\[/);
    expect(words(html)).toContain("A+ Outstanding");
    expect(words(html)).toContain('the GPA shows "-" until every subject has a grade');
  });

  it("has Nepali for all of it", () => {
    structure(50, FIELDS);
    expect(() => assessment(ne)).not.toThrow();
    answers = { "/api/cas/internal-exams/activities": { saved: true, revision: 2, fields: [{ id: "eca", name: "ECA", fullMarks: 5 }] } };
    expect(() => [show(<InternalActivitiesConfiguration t={ne} />, ne), show(<InternalGradingScale t={ne} />, ne)]).not.toThrow();
  });
});
