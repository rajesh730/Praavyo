// The Publish results page, for CAS and for the Internal Exam: every grade with
// what the school has to do next, and the dialogs that publish and unpublish.
import { useCas } from "@pravyo/cas/components/layout/CasLayout";
import { useCasQuery } from "@pravyo/cas/lib/client/useCas";
import { PUBLISH_KINDS } from "@pravyo/cas/lib/client/publishGrades";
import { clearRememberedState, rememberValue } from "@pravyo/ui/rememberedState";
import PublishGradesPage from "@pravyo/cas/components/result/PublishGradesPage";
import PublishCheckDialog from "@pravyo/cas/components/result/PublishCheckDialog";
import { PublishReadyDialog, UnpublishDialog } from "@pravyo/cas/components/result/PublishDialogs";
import AssessmentPage from "@pravyo/cas/components/assessment/AssessmentPage";
import StudentResultPage from "@pravyo/cas/components/result/StudentResultPage";
import PublishedResultsPage from "@pravyo/cas/components/result/PublishedResultsPage";
import InternalMarkEntryPage from "@pravyo/cas/components/internal-exam/InternalMarkEntryPage";
import InternalResultsPage from "@pravyo/cas/components/internal-exam/InternalResultsPage";
import InternalPublishedResultsPage from "@pravyo/cas/components/internal-exam/InternalPublishedResultsPage";
import { actions, buttonOf, draw, en, ne, words } from "../helpers/drawnScreen";

let mockAddress = "";
jest.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(mockAddress), usePathname: () => "/" }));
jest.mock("@pravyo/cas/components/layout/CasLayout", () => ({ useCas: jest.fn() }));
jest.mock("@pravyo/cas/lib/client/useCas", () => ({
  useCasQuery: jest.fn(),
  useCasMutation: () => ({ run: jest.fn(), pending: false, error: "", success: "", setError: jest.fn(), setSuccess: jest.fn() }),
  casFetch: jest.fn(),
  invalidateCasQueryCache: jest.fn(),
}));

const rowsOf = (html) => Object.fromEntries([...html.matchAll(/<li\b[^>]*>(.*?)<\/li>/gs)].map(([, inner]) => [/Grade \d+/.exec(inner)?.[0], inner]));

const line = (grade, state, over) => ({
  grade, exam: `x-${grade.at(-1)}`, state, total: 40, published: 0, toPublish: 40, missingMarks: 0, subjects: [], needsCreditHours: [], reminded: false, ...over,
});
const sita = { id: "t1", name: "Sita Sharma" };
const maths = (over) => ({ id: "mat", titleEn: "Mathematics", titleNe: "गणित", missing: 2, students: ["Hari", "Gita"], teachers: [sita], ...over });
const ready = (grade, over) => line(grade, "READY", over);
const out = (grade, over) => line(grade, "PUBLISHED", { published: 40, toPublish: 0, ...over });
const missing = (grade, over) => line(grade, "MISSING", { missingMarks: 2, subjects: [maths()], ...over });

function showScreen({ t = en, calendar = "BS", answers = {}, year = { id: "y1", label: "2083" } } = {}) {
  useCas.mockReturnValue({
    school: { grades: ["Grade 1", "Grade 2"], gradeSections: {} }, years: year ? [year] : [], academicYear: year, setYearId: jest.fn(),
    actor: { role: "SCHOOL_ADMIN", calendar }, lang: t === ne ? "ne" : "en", t,
    api: { audience: "school", cas: (path) => `/api/cas${path}`, internal: (path = "") => `/api/cas/internal-exams${path}` },
  });
  const asked = [];
  useCasQuery.mockImplementation((path) => {
    if (path) asked.push(path);
    const key = path && Object.keys(answers).find((start) => path.startsWith(start));
    return { data: key ? answers[key] : null, loading: Boolean(path && !key), refreshing: false, error: "", reload: () => {}, setData: () => {} };
  });
  return asked;
}

const OVERVIEW = { CAS: "/api/cas/results/exam-publishing?", INTERNAL: "/api/cas/internal-exams/publish?" };
function page(kind, grades, { exam = {}, exams, ...screen } = {}) {
  const shown = exam && { id: "e1", name: "First Terminal", issueDate: "2083/09/10", academicYear: "y1", ...exam };
  showScreen({ ...screen, answers: { [OVERVIEW[kind]]: { exam: shown, exams: exams || (shown ? [{ id: "e1", name: "First Terminal" }] : []), grades } } });
  return draw(<PublishGradesPage kind={kind} />);
}

afterEach(() => {
  mockAddress = "";
  clearRememberedState();
});

describe.each(["CAS", "INTERNAL"])("Publish results page: %s", (kind) => {
  it("shows every grade with the one thing to do next", () => {
    const rows = rowsOf(page(kind, [ready("Grade 1"), missing("Grade 2"), out("Grade 3"), line("Grade 4", "NOT_STARTED", { subjects: [maths()] })]));
    expect(words(rows["Grade 1"])).toContain("Ready · 40 students");
    expect(actions(rows["Grade 1"])).toEqual(["Check"]);
    expect(words(rows["Grade 2"])).toContain("2 marks missing");
    expect(words(rows["Grade 2"])).toContain("Mathematics (Sita Sharma): Hari, Gita");
    expect(actions(rows["Grade 2"])).toEqual(["Remind teacher", "See list"]);
    expect(words(rows["Grade 3"])).toContain("Published");
    expect(actions(rows["Grade 3"])).toEqual(["View", "Unpublish"]);
    expect(words(rows["Grade 4"])).toContain("No marks yet");
    expect(actions(rows["Grade 4"])).toEqual(["Remind teacher"]);
  });

  it("publishes every ready grade with one button, and only those", () => {
    expect(buttonOf(page(kind, [ready("Grade 1"), missing("Grade 2"), out("Grade 3"), ready("Grade 4")]), "Publish 2 ready grades").disabled).toBe(false);
    expect(buttonOf(page(kind, [ready("Grade 1")]), "Publish 1 ready grade")).toBeDefined();
    expect(page(kind, [missing("Grade 1"), out("Grade 2")])).not.toMatch(/ready grade/);
  });

  it("names a few students and subjects, and counts the rest", () => {
    const [row] = Object.values(rowsOf(page(kind, [missing("Grade 1", {
      missingMarks: 9,
      subjects: [maths({ missing: 5, students: ["Hari", "Gita", "Ram"] }), maths({ id: "nep", titleEn: "Nepali", missing: 3, students: ["A", "B", "C"] }), maths({ id: "sci", titleEn: "Science", missing: 1 })],
    })])));
    expect(words(row)).toContain("Mathematics (Sita Sharma): Hari, Gita, Ram and 2 more");
    expect(words(row)).toContain("Nepali (Sita Sharma): A, B, C");
    expect(words(row)).not.toContain("Science");
    expect(words(row)).toContain("and 1 more subject");
  });

  it("reminds a teacher once a day", () => {
    const row = rowsOf(page(kind, [missing("Grade 1", { reminded: true })]))["Grade 1"];
    expect(words(row)).toContain("Reminded today");
    expect(actions(row)).toEqual(["See list"]);
  });

  it("asks for a teacher when nobody enters the marks yet", () => {
    const row = rowsOf(page(kind, [missing("Grade 1", { subjects: [maths({ teachers: [] })] })]))["Grade 1"];
    expect(words(row)).toContain("Mathematics (no teacher yet): Hari, Gita");
    expect(actions(row)).toEqual(["Choose teachers", "See list"]);
    expect(row).toContain(kind === "CAS" ? 'href="/school/cas/exams"' : 'href="/school/dashboard?tab=teachers"');
  });

  it("names the subjects without credit hours, and opens Subjects", () => {
    const row = rowsOf(page(kind, [line("Grade 1", "CREDIT_HOURS", { needsCreditHours: [{ id: "com", titleEn: "Computer", titleNe: "" }] })]))["Grade 1"];
    expect(words(row)).toContain("Credit hours missing: Computer");
    expect(actions(row)).toEqual(["Open Subjects"]);
    expect(row).toContain('href="/school/dashboard?tab=subjects"');
  });

  it("shows the issue date in the school's own calendar", () => {
    expect(words(page(kind, [ready("Grade 1")]))).toContain("Issue date: पुस १०, २०८३");
    expect(words(page(kind, [ready("Grade 1")], { calendar: "AD" }))).toMatch(/Issue date: .*Dec.* 2026/);
  });

  it("offers a choice of exam only when there is more than one", () => {
    const exams = [{ id: "e1", name: "First Terminal" }, { id: "e2", name: "Second Terminal" }];
    expect(page(kind, [ready("Grade 1")])).not.toContain("<select");
    expect(page(kind, [ready("Grade 1")], { exams })).toMatch(/<select.*First Terminal.*Second Terminal.*<\/select>/s);
  });

  it("opens the exam in the address, else the year's own", () => {
    const answers = {};
    mockAddress = "exam=e7";
    let asked = showScreen({ answers });
    draw(<PublishGradesPage kind={kind} />);
    expect(asked).toEqual([`${OVERVIEW[kind]}exam=e7`]);
    mockAddress = "";
    asked = showScreen({ answers });
    expect(words(draw(<PublishGradesPage kind={kind} />))).toContain("Checking every grade…");
    expect(asked).toEqual([`${OVERVIEW[kind]}academicYear=y1`]);
  });

  it("sends the school to Manage Exams when the year has no exam", () => {
    const html = page(kind, [], { exam: null });
    expect(words(html)).toContain("No exam yet");
    expect(actions(html)).toContain("Manage Exams");
    expect(html).toContain(`href="${PUBLISH_KINDS[kind].manage}"`);
    showScreen({ year: null });
    expect(words(draw(<PublishGradesPage kind={kind} />))).toContain("No exam yet");
  });

  it("says everything in Nepali too", () => {
    const grades = [
      ready("Grade 1"), missing("Grade 2"), out("Grade 3"), line("Grade 4", "NOT_STARTED", { subjects: [maths({ teachers: [] })] }),
      line("Grade 5", "EMPTY", { total: 0, toPublish: 0 }), line("Grade 6", "CREDIT_HOURS", { needsCreditHours: [{ id: "com", titleEn: "Computer", titleNe: "कम्प्युटर" }] }),
      ready("Grade 7", { published: 38, toPublish: 2 }), line("Grade 8", "PARTLY", { missingMarks: 2, subjects: [maths({ missing: 9 }), maths({ id: "a" }), maths({ id: "b" })], reminded: true }),
    ];
    const html = words(page(kind, grades, { t: ne, exams: [{ id: "e1", name: "First Terminal" }, { id: "e2", name: "Second Terminal" }] }));
    expect(html).toContain("तयार · 40 विद्यार्थी");
    expect(html).toContain("गणित (Sita Sharma): Hari, Gita");
    expect(html).not.toMatch(/undefined|null|NaN/);
    expect(() => page(kind, [], { t: ne, exam: null })).not.toThrow();
    expect(() => page(kind, [ready("Grade 1")], { t: ne, exam: { issueDate: "" } })).not.toThrow();
  });
});

describe("what differs between the two exams", () => {
  it("prints an issue date on every CAS card, so CAS asks for one before publishing", () => {
    const cas = page("CAS", [ready("Grade 1")], { exam: { issueDate: "" } });
    expect(words(cas)).toContain("Set the issue date before publishing.");
    expect(actions(cas)).not.toContain("Publish 1 ready grade");
    const internal = page("INTERNAL", [ready("Grade 1")], { exam: { issueDate: "" } });
    expect(words(internal)).not.toContain("Set the issue date");
    expect(actions(internal)).toContain("Publish 1 ready grade");
  });

  it("names the grades with nothing in the exam on one line, not a row each", () => {
    const empty = (grade) => line(grade, "EMPTY", { total: 0, toPublish: 0 });
    const cas = page("CAS", [ready("Grade 1"), empty("Grade 2"), empty("Grade 3")]);
    expect(Object.keys(rowsOf(cas))).toEqual(["Grade 1"]);
    expect(words(cas)).toContain("No themes in this exam: Grade 2, Grade 3");
    const internal = page("INTERNAL", [empty("Grade 1")]);
    expect(rowsOf(internal)).toEqual({});
    expect(words(internal)).toContain("No subjects in this exam: Grade 1");
    expect(words(page("CAS", [ready("Grade 1")]))).not.toContain("in this exam");
  });

  it("CAS: a partly marked grade can be checked, or finished first", () => {
    const row = rowsOf(page("CAS", [line("Grade 1", "PARTLY", { missingMarks: 2, subjects: [maths()] })]))["Grade 1"];
    expect(words(row)).toContain("2 marks not finished");
    expect(actions(row)).toEqual(["Check", "Remind teacher"]);
  });

  it("CAS: a student who joined after publishing is still to publish", () => {
    const rows = rowsOf(page("CAS", [
      ready("Grade 1", { published: 38, toPublish: 2 }), missing("Grade 2", { published: 38, toPublish: 2 }), out("Grade 3", { published: 38, total: 40, toPublish: 2 }),
    ]));
    expect(words(rows["Grade 1"])).toContain("38 published · 2 new students ready");
    expect(actions(rows["Grade 1"])).toEqual(["Check", "View", "Unpublish"]);
    expect(words(rows["Grade 2"])).toContain("38 published · 2 marks missing");
    expect(words(rows["Grade 3"])).toContain("Published · 38 of 40 students");
  });
});

describe("links to other screens open on the same grade and exam", () => {
  const open = ({ href, choices }) => {
    Object.entries(choices).forEach(([key, value]) => rememberValue(key, value));
    return href;
  };
  const asks = (asked, start) => Object.fromEntries(new URL(asked.findLast((path) => path.startsWith(start)), "http://localhost").searchParams);
  const grade2 = { grade: "Grade 2", exam: "x2" };
  const row = { student: "s2", subject: "mat" };
  const students = [{ id: "s1", name: "Hari" }, { id: "s2", name: "Gita" }];
  const casAnswers = {
    "/api/cas/exams?": { exams: [{ id: "x1", name: "First", isCurrent: true }, { id: "x2", name: "Second" }], assignments: [{ id: "a1", exam: "x1", subject: "mat", themeKey: "T1" }, { id: "a2", exam: "x2", subject: "mat", themeKey: "T2" }] },
    "/api/cas/curriculum?": [{ id: "nep", titleEn: "Nepali", themes: [] }, { id: "mat", titleEn: "Mathematics", themes: [{ key: "T1" }, { key: "T2" }] }],
    "/api/cas/students?": students, "/api/cas/themes?": { themes: [{ key: "T2", titleEn: "Numbers" }] },
  };
  const internalAnswers = {
    "/api/cas/internal-exams?": { exams: [{ id: "x2", name: "First", published: true }, { id: "x9", name: "Second", published: true }], subjects: [] },
    "/api/cas/students?": students,
  };

  it("CAS: cards, published cards and one student's marks", () => {
    const { screens } = PUBLISH_KINDS.CAS;
    let asked = showScreen({ answers: casAnswers });
    expect(open(screens.cards(grade2))).toBe("/school/cas/student-result");
    draw(<StudentResultPage />);
    expect(asks(asked, "/api/cas/results/cards?")).toMatchObject({ grade: "Grade 2", examId: "x2" });

    asked = showScreen({ answers: casAnswers });
    expect(open(screens.published(grade2))).toBe("/school/cas/published-results");
    draw(<PublishedResultsPage />);
    expect(asks(asked, "/api/cas/reports?")).toMatchObject({ grade: "Grade 2", exam: "x2", status: "PUBLISHED" });

    asked = showScreen({ answers: casAnswers });
    expect(open(screens.marks(grade2, row))).toBe("/school/cas/assessment");
    draw(<AssessmentPage />);
    expect(asks(asked, "/api/cas/sheet?")).toMatchObject({ grade: "Grade 2", exam: "x2", subject: "mat", student: "s2" });
  });

  it("Internal Exam: cards, published cards and the grade's marks", () => {
    const { screens } = PUBLISH_KINDS.INTERNAL;
    let asked = showScreen({ answers: internalAnswers });
    expect(open(screens.cards(grade2))).toBe("/school/internal-exam/results");
    draw(<InternalResultsPage />);
    expect(asks(asked, "/api/cas/internal-exams/cards?")).toEqual({ exam: "x2" });

    asked = showScreen({ answers: internalAnswers });
    expect(open(screens.published(grade2))).toBe("/school/internal-exam/published-results");
    draw(<InternalPublishedResultsPage />);
    expect(asks(asked, "/api/cas/internal-exams/published?")).toMatchObject({ grade: "Grade 2", exam: "x2" });

    asked = showScreen({ answers: internalAnswers });
    expect(open(screens.marks(grade2, row))).toBe("/school/internal-exam/marks");
    draw(<InternalMarkEntryPage />);
    expect(asks(asked, "/api/cas/internal-exams/sheet?")).toEqual({ exam: "x2" });
  });
});

describe("publishing several grades", () => {
  const dialog = (over) => draw(<PublishReadyDialog t={en} lines={[ready("Grade 1"), ready("Grade 4", { toPublish: 1 })]} step={null} onCancel={() => {}} onPublish={() => {}} {...over} />);

  it("lists what goes out and waits for the tick", () => {
    const html = dialog();
    expect(words(html)).toContain("Grade 1 40 students");
    expect(words(html)).toContain("Grade 4 1 student");
    expect(words(html)).toContain("I have checked these results and they are correct.");
    expect(buttonOf(html, "Publish 2 grades").disabled).toBe(true);
  });

  it("shows which grade is going out, and can't be left halfway", () => {
    const html = dialog({ step: { grade: "Grade 4", place: 2, of: 2 } });
    expect(words(html)).toContain("Publishing Grade 4 (2 of 2)…");
    expect(actions(html)).toEqual([]);
  });

  it("has its Nepali", () => {
    expect(() => dialog({ t: ne })).not.toThrow();
    expect(() => dialog({ t: ne, step: { grade: "Grade 4", place: 2, of: 2 } })).not.toThrow();
  });
});

describe.each(["CAS", "INTERNAL"])("unpublishing: %s", (kind) => {
  const dialog = (over) => draw(<UnpublishDialog t={en} kind={kind} line={out("Grade 3")} examName="First Terminal" year="y1" onCancel={() => {}} onConfirm={() => {}} {...over} />);

  it("says what families lose, and offers to correct one card instead", () => {
    showScreen();
    const html = dialog();
    expect(words(html)).toContain("Students and parents stop seeing these 40 results until you publish them again.");
    expect(words(html)).toContain("Only one student's mark is wrong?");
    expect(html).toContain(`href="${PUBLISH_KINDS[kind].screens.published({ grade: "Grade 3", exam: "x-3" }).href}"`);
    expect(buttonOf(html, "Unpublish").disabled).toBe(true);
    expect(() => dialog({ t: ne })).not.toThrow();
  });
});

describe("one grade's check", () => {
  const nepali = (over) => ({ student: "s1", name: "Ram", rollNumber: "5", section: "", subject: "nep", subjectEn: "Nepali", subjectNe: "नेपाली", assessed: 0, outcomes: 6, ...over });
  const mathsRow = (over) => nepali({ subject: "mat", subjectEn: "Mathematics", subjectNe: "गणित", ...over });
  const checkOf = (state, over) => ({ ...line("Grade 1", state, { total: 20, toPublish: 20 }), name: "First Terminal", issueDate: "2083/09/08", alreadyPublished: 0, missing: [], ...over });
  function dialog(state, over, { kind = "CAS", t = en, ...props } = {}) {
    showScreen({ t });
    return draw(<PublishCheckDialog t={t} kind={kind} grade="Grade 1" examName="First Terminal" year="y1" check={checkOf(state, over)} onCancel={() => {}} onPublish={() => {}} onNotAttempted={() => {}} {...props} />);
  }
  const withTeacher = (teachers) => ({ subjects: [{ id: "nep", titleEn: "Nepali", titleNe: "नेपाली", missing: 1, students: ["Ram"], teachers }] });

  it("asks only for the final check when the grade is ready", () => {
    const html = dialog("READY");
    expect(words(html)).toContain("Publish Grade 1?");
    expect(words(html)).toContain("All 20 cards go out together.");
    expect(words(html)).toContain("I have checked these results and they are correct.");
    expect(actions(html)).toEqual(["See the cards", "Cancel", "Publish 20 results"]);
    expect(buttonOf(html, "Publish 20 results").disabled).toBe(true);
  });

  it("doesn't let a subject without marks through, and offers Didn't attempt for it", () => {
    const html = dialog("MISSING", { missing: [nepali()], ...withTeacher([sita]) });
    expect(words(html)).toContain("Marks are missing for 1 student.");
    expect(words(html)).toContain("Nepali · no marks · Sita Sharma");
    expect(actions(html)).toEqual(["Nepali", "Didn't attempt", "Close"]);
    expect(html).toContain('href="/school/cas/assessment"');
    expect(html).not.toMatch(/Not attended|given 0|given level|Publish anyway/);
  });

  it("shows everything still to do at once: the issue date, credit hours and missing marks", () => {
    const html = dialog("MISSING", { issueDate: "", needsCreditHours: [{ id: "com", titleEn: "Computer", titleNe: "" }], missing: [nepali()] });
    expect(words(html)).toContain("Set the issue date");
    expect(words(html)).toContain("No credit hours yet: Computer.");
    expect(actions(html)).toEqual(["Open Subjects", "Nepali", "Didn't attempt", "Close"]);
  });

  it("offers one tap for a student who attempted nothing", () => {
    const html = dialog("MISSING", { missing: [nepali(), mathsRow()] });
    expect(actions(html)).toEqual(["Didn't attempt all 2", "Nepali", "Didn't attempt", "Mathematics", "Didn't attempt", "Close"]);
  });

  it("CAS: lets a partly marked subject through once the school agrees", () => {
    const html = dialog("PARTLY", { missing: [nepali({ assessed: 4 })] });
    expect(words(html)).toContain("4 of 6 outcomes");
    expect(words(html)).toContain("Publish with the marks entered.");
    expect(actions(html)).toEqual(["Nepali", "See the cards", "Cancel", "Publish 20 results"]);
  });

  it("Internal Exam: names the empty part, and offers Didn't attempt only for the written exam", () => {
    const html = dialog("MISSING", {
      missing: [nepali({ assessed: 1, outcomes: 2, parts: ["TH"], examBlank: true }), mathsRow({ assessed: 1, outcomes: 2, parts: ["Class work"], examBlank: false })],
    }, { kind: "INTERNAL" });
    expect(words(html)).toContain("Nepali · Theory missing");
    expect(words(html)).toContain("Mathematics · Class work missing");
    expect(actions(html)).toEqual(["Nepali", "Didn't attempt", "Mathematics", "Close"]);
    expect(html).toContain('href="/school/internal-exam/marks"');
    const nepaliWords = words(dialog("MISSING", { missing: [nepali({ assessed: 1, parts: ["TH", "INT"], examBlank: true })] }, { kind: "INTERNAL", t: ne }));
    expect(nepaliWords).toContain("सैद्धान्तिक, आन्तरिक बाँकी");
  });

  it("counts the students from the list itself", () => {
    expect(words(dialog("MISSING", { missing: [nepali(), mathsRow(), nepali({ student: "s2", name: "Sita" })] }))).toContain("Marks are missing for 2 students.");
    expect(words(dialog("PARTLY", { missing: [nepali({ assessed: 4 })] }))).toContain("1 student has only some of their marks.");
  });

  it("Internal Exam: publishes without an issue date", () => {
    expect(actions(dialog("READY", { issueDate: "" }, { kind: "INTERNAL" }))).toContain("Publish 20 results");
    expect(actions(dialog("READY", { issueDate: "" }))).not.toContain("Publish 20 results");
  });

  it("stops until credit hours are filled in, and links to Subjects", () => {
    const html = dialog("CREDIT_HOURS", { needsCreditHours: [{ id: "com", titleEn: "Computer", titleNe: "कम्प्युटर" }] });
    expect(words(html)).toContain('choose "Not counted in GPA" there');
    expect(html).toContain('href="/school/dashboard?tab=subjects"');
    expect(actions(html)).toEqual(["Open Subjects", "Close"]);
  });

  it("only the new students' cards go out in a grade published before", () => {
    const html = dialog("READY", { toPublish: 2, published: 18, alreadyPublished: 18 });
    expect(words(html)).toContain("18 cards are already published. These 2 go out now.");
    expect(actions(html)).toContain("Publish 2 results");
  });

  it("has its Nepali in every state", () => {
    const rows = [nepali({ parts: ["TH"], examBlank: true }), mathsRow({ assessed: 1, parts: ["TH"] })];
    for (const kind of ["CAS", "INTERNAL"]) {
      expect(() => dialog("READY", {}, { kind, t: ne })).not.toThrow();
      expect(() => dialog("READY", { alreadyPublished: 18, toPublish: 2 }, { kind, t: ne })).not.toThrow();
      expect(() => dialog("MISSING", { issueDate: "", missing: rows, needsCreditHours: [{ id: "c", titleEn: "Computer", titleNe: "कम्प्युटर" }] }, { kind, t: ne })).not.toThrow();
      expect(() => dialog("PARTLY", { missing: [nepali({ assessed: 4 })] }, { kind, t: ne })).not.toThrow();
      expect(() => dialog("PUBLISHED", { toPublish: 0 }, { kind, t: ne })).not.toThrow();
      expect(() => dialog("READY", {}, { kind, t: ne, check: null })).not.toThrow();
    }
  });
});
