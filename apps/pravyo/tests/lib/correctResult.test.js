// Correcting one student's published card, for CAS and for the Internal Exam:
// the screen, the way to it, and the locked marks that lead there.
import { useCas } from "@pravyo/cas/components/layout/CasLayout";
import { useCasQuery } from "@pravyo/cas/lib/client/useCas";
import { CORRECTION_KINDS } from "@pravyo/cas/lib/client/cardCorrection";
import { clearRememberedState } from "@pravyo/ui/rememberedState";
import CorrectResultPage from "@pravyo/cas/components/result/CorrectResultPage";
import { CorrectionSaved, SubjectEditor } from "@pravyo/cas/components/result/CorrectionParts";
import PublishedResultsPage from "@pravyo/cas/components/result/PublishedResultsPage";
import InternalPublishedResultsPage from "@pravyo/cas/components/internal-exam/InternalPublishedResultsPage";
import InternalMarkEntryPage from "@pravyo/cas/components/internal-exam/InternalMarkEntryPage";
import AssessmentBook from "@pravyo/cas/components/assessment/AssessmentBook";
import CasRoute from "@/app/school/cas/published-results/correct/page";
import InternalRoute from "@/app/school/internal-exam/published-results/correct/page";
import { actions, buttonOf, draw, en, linkTo, ne, words } from "../helpers/drawnScreen";

let mockAddress = "report=r1";
jest.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(mockAddress), usePathname: () => "/" }));
jest.mock("@pravyo/cas/components/layout/CasLayout", () => ({ useCas: jest.fn() }));
jest.mock("@pravyo/cas/lib/client/useCas", () => ({
  useCasQuery: jest.fn(),
  useCasMutation: () => ({ run: jest.fn(), pending: false, error: "", success: "", setError: jest.fn(), setSuccess: jest.fn() }),
  casFetch: jest.fn(),
  invalidateCasQueryCache: jest.fn(),
}));

const YEAR = { id: "y1", label: "2083", startDate: "2026-04-14" };

/** Answers by the start of the address asked; an Error is what the server refused with. */
function school({ t = en, calendar = "BS", audience = "school", answers = {} } = {}) {
  useCas.mockReturnValue({
    school: { grades: ["Grade 2"], gradeSections: {} }, years: [YEAR], academicYear: YEAR, setYearId: jest.fn(),
    actor: { role: "SCHOOL_ADMIN", calendar }, lang: t === ne ? "ne" : "en", t,
    api: { audience, cas: (path) => `/api/cas${path}`, internal: (path = "") => `/api/cas/internal-exams${path}` },
  });
  const asked = [];
  useCasQuery.mockImplementation((path) => {
    if (path) asked.push(path);
    const key = path && Object.keys(answers).find((start) => path.startsWith(start));
    const answer = key ? answers[key] : null;
    const refused = answer instanceof Error;
    return { data: refused ? null : answer, error: refused ? answer.message : "", loading: Boolean(path && !key), refreshing: false, reload: () => {}, setData: () => {} };
  });
  return asked;
}

const score = (outcome, level = null) => ({
  serial: 1, outcome, titleEn: `Outcome ${outcome}`, titleNe: `उपलब्धि ${outcome}`, revision: level ? 1 : 0, attempts: [],
  regularLevel: level, regularDate: level ? "2026-06-01" : "", remedialLevel: null, remedialDate: "", acceptedLevel: level,
});
const page = (key, titleEn, titleNe, rows) => ({ themeKey: key, titleEn, titleNe, rows });
const card = (over) => ({
  report: "r1", grade: "Grade 2", student: { id: "s1", name: "Hari Rai", rollNumber: "4" }, year: YEAR,
  exam: { id: "x2", name: "First Terminal" }, corrections: [], ...over,
});
const CARDS = {
  CAS: card({
    kind: "CAS", today: "2026-12-24",
    subjects: [
      { id: "mat", titleEn: "Mathematics", titleNe: "गणित", grade: "NG", obtained: 0, fullMarks: 0, notAttempted: true, pages: [page("T1", "Numbers", "सङ्ख्या", [score("a"), score("b")]), page("T2", "Shapes", "आकार", [score("c")])] },
      { id: "nep", titleEn: "Nepali", titleNe: "नेपाली", grade: "A", obtained: 7, fullMarks: 8, notAttempted: false, pages: [page("T1", "Myself", "म", [score("d", 4), score("e", 3)]), page("T2", "My family", "मेरो परिवार", [score("f", 3), score("g")])] },
    ],
  }),
  INTERNAL: card({
    kind: "INTERNAL",
    subjects: [
      ["mat", "Mathematics", "गणित", "NG", { theory: null, internal: { INT: 45 }, absent: true }],
      ["nep", "Nepali", "नेपाली", "A", { theory: 40, internal: { INT: 44 }, absent: false }],
    ].map(([id, titleEn, titleNe, grade, entry]) => ({
      id, titleEn, titleNe, grade, obtained: grade === "NG" ? null : 84, fullMarks: 100, notAttempted: entry.absent, entry,
      structure: { theoryFullMarks: 50, internalFullMarks: 50, fields: [] },
      columns: [{ key: "TH", part: "theory", label: "TH", fullMarks: 50 }, { key: "INT", part: "internal", label: "INT", fullMarks: 50 }],
    })),
  }),
};
const OPENED = [{
  id: "c1", at: "2026-12-20T06:00:00.000Z", byName: "Green School", reason: "Took the exam later",
  changes: [{ subject: "sci", titleEn: "Science", titleNe: "विज्ञान", from: { grade: "NG", obtained: null }, to: { grade: "B+", obtained: 74 } }],
  gpa: { from: null, to: 3.42 },
}];
const PUBLISHED = { CAS: "/school/cas/published-results", INTERNAL: "/school/internal-exam/published-results" };

/** The screen, opened on one card. */
function open(kind, data = CARDS[kind], screen) {
  const asked = school({ ...screen, answers: { [CORRECTION_KINDS[kind].load("r1")]: data } });
  return { asked, html: draw(<CorrectResultPage kind={kind} />) };
}

afterEach(() => {
  mockAddress = "report=r1";
  clearRememberedState();
});

describe.each(["CAS", "INTERNAL"])("Correct a result: %s", (kind) => {
  it("opens one student's card with every subject's grade, and nothing chosen yet", () => {
    const { asked, html } = open(kind);
    expect(asked).toEqual([CORRECTION_KINDS[kind].load("r1")]);
    expect(words(html)).toContain("Hari Rai · Roll 4 · Grade 2 · First Terminal");
    expect(actions(html)).toEqual(["Published Results", "Mathematics NG", "Nepali A", "Took the exam later", "Mark typed wrongly", "Save correction"]);
    expect(buttonOf(html, "Mathematics NG").pressed).toBe(false);
    expect(html).not.toContain("Didn't attempt");
    expect(linkTo(html, "Published Results")).toBe(PUBLISHED[kind]);
  });

  it("can't be saved before a mark is changed, and says so", () => {
    const { html } = open(kind);
    expect(buttonOf(html, "Save correction").disabled).toBe(true);
    expect(words(html)).toContain("Choose a subject and change its marks.");
  });

  it("says who is told, and that the reason stays with the school", () => {
    const text = words(open(kind).html);
    expect(text).toContain("Only Hari Rai and their parents get an alert. The other cards stay as they are.");
    expect(text).toContain("Only the school sees the reason.");
  });

  it("shows the earlier corrections, only when there are any", () => {
    expect(words(open(kind).html)).not.toContain("Earlier corrections");
    const text = words(open(kind, { ...CARDS[kind], corrections: OPENED }).html);
    expect(text).toContain("Earlier corrections");
    expect(text).toContain("Science: NG → B+");
    expect(text).toContain("GPA: - → 3.42");
    expect(text).toContain("Took the exam later");
    expect(text).toContain("Green School");
    expect(text).toContain("Poush 5, 2083");
    expect(words(open(kind, { ...CARDS[kind], corrections: OPENED }, { calendar: "AD" }).html)).toContain("Dec 20, 2026");
  });

  it("says why a card can't be corrected, and leads back", () => {
    const { html } = open(kind, new Error("This card is not published."));
    expect(words(html)).toContain("This card is not published.");
    expect(actions(html)).toEqual(["Published Results"]);
    mockAddress = "";
    const asked = school();
    const nothing = draw(<CorrectResultPage kind={kind} />);
    expect(asked).toEqual([]);
    expect(words(nothing)).toContain("Choose the card to correct in Published Results.");
    expect(linkTo(nothing, "Published Results")).toBe(PUBLISHED[kind]);
  });

  it("shows the corrected card's changes and what to do next", () => {
    school();
    const saved = { changes: [{ subject: "mat", titleEn: "Mathematics", titleNe: "गणित", from: { grade: "NG", obtained: null }, to: { grade: "A", obtained: 80 } }], gpa: { from: null, to: 3.6 } };
    const html = draw(<CorrectionSaved kind={kind} card={CARDS[kind]} saved={saved} onAgain={() => {}} />);
    expect(words(html)).toContain("Hari Rai's card is corrected");
    expect(words(html)).toContain("Mathematics: NG → A");
    expect(words(html)).toContain("GPA: - → 3.60");
    expect(actions(html)).toEqual(["Correct another mark", "See the card"]);
    expect(linkTo(html, "See the card")).toBe(PUBLISHED[kind]);
    const same = draw(<CorrectionSaved kind={kind} card={CARDS[kind]} saved={{ ...saved, gpa: { from: 3.6, to: 3.6 } }} onAgain={() => {}} />);
    expect(words(same)).not.toContain("GPA");
  });

  it("has every word in Nepali", () => {
    const { html } = open(kind, { ...CARDS[kind], corrections: OPENED }, { t: ne });
    expect(words(html)).toContain("गणित NG");
    for (const subject of CARDS[kind].subjects) editor(kind, subject.id, undefined, ne);
    draw(<CorrectionSaved kind={kind} card={CARDS[kind]} saved={{ changes: OPENED[0].changes, gpa: OPENED[0].gpa }} onAgain={() => {}} />);
    open(kind, new Error("x"), { t: ne });
    mockAddress = "";
    school({ t: ne });
    draw(<CorrectResultPage kind={kind} />);
  });
});

/** One subject's editor; `change` turns its first draft into the one drawn. */
function editor(kind, id, change = (draft) => draft, t = en) {
  school({ t });
  const subject = CARDS[kind].subjects.find((row) => row.id === id);
  const draft = change(CORRECTION_KINDS[kind].start(subject), subject);
  return draw(<SubjectEditor kind={kind} card={CARDS[kind]} subject={subject} draft={draft} onChange={() => {}} />);
}
const ticked = (html) => /<input type="checkbox"[^>]*\schecked=""/.test(html);
const box = (html, name) => {
  const [, attributes] = new RegExp(`<label[^>]*><span[^>]*>${name}</span><input([^>]*)>`).exec(html) || [];
  return attributes && { value: /value="([^"]*)"/.exec(attributes)[1], disabled: /\sdisabled/.test(attributes), wrong: /aria-invalid="true"/.test(attributes) };
};
const themes = (html) => [...html.matchAll(/<details([^>]*)>\s*<summary[^>]*>(.*?)<\/summary>/gs)].map(([, attributes, name]) => [words(name), /\sopen/.test(attributes)]);

describe("one subject's marks: CAS", () => {
  it("shows only the tick while the student didn't attempt it", () => {
    const html = editor("CAS", "mat");
    expect(ticked(html)).toBe(true);
    expect(words(html)).toContain("Didn't attempt (NG)");
    expect(html).not.toContain("<select");
  });

  it("asks for every theme's scores once the tick is off", () => {
    const html = editor("CAS", "mat", (draft) => ({ ...draft, notAttempted: false }));
    expect(ticked(html)).toBe(false);
    expect(themes(html)).toEqual([["Numbers 0/2", true], ["Shapes 0/1", true]]);
    expect(html).toContain('aria-label="Regular mark, outcome 1"');
  });

  it("opens a theme that has a blank, and folds one that has every score", () => {
    expect(themes(editor("CAS", "nep"))).toEqual([["Myself 2/2", false], ["My family 1/2", true]]);
  });
});

describe("one subject's marks: Internal Exam", () => {
  it("keeps the internal marks open while the written paper is NG", () => {
    const html = editor("INTERNAL", "mat");
    expect(ticked(html)).toBe(true);
    expect(box(html, "Theory / 50")).toEqual({ value: "", disabled: true, wrong: false });
    expect(box(html, "Internal / 50")).toEqual({ value: "45", disabled: false, wrong: false });
  });

  it("asks for the written mark once the tick is off", () => {
    const html = editor("INTERNAL", "mat", () => ({ TH: "30" }));
    expect(ticked(html)).toBe(false);
    expect(box(html, "Theory / 50")).toEqual({ value: "30", disabled: false, wrong: false });
  });

  it("marks a box that isn't a mark in red", () => {
    expect(box(editor("INTERNAL", "nep", () => ({ TH: "12." })), "Theory / 50").wrong).toBe(true);
  });
});

describe("the way to the screen", () => {
  it("has its own address for each kind of exam", () => {
    expect([CasRoute().props.kind, InternalRoute().props.kind]).toEqual(["CAS", "INTERNAL"]);
  });

  const snapshot = { student: { name: "Hari Rai", grade: "Grade 2" }, subjects: [], examTitle: "First Terminal" };

  it("starts from each published card of an exam", () => {
    school({ answers: { "/api/cas/reports?": [{ id: "r1", exam: "x2", status: "PUBLISHED", snapshot }] } });
    expect(linkTo(draw(<PublishedResultsPage />), "Correct")).toBe("/school/cas/published-results/correct?report=r1");
    school({ answers: { "/api/cas/internal-exams/published?": [{ id: "r2", snapshot }] } });
    expect(linkTo(draw(<InternalPublishedResultsPage />), "Correct")).toBe("/school/internal-exam/published-results/correct?report=r2");
  });

  it("isn't offered on a whole-year card, which has no marks of its own", () => {
    school({ answers: { "/api/cas/reports?": [{ id: "r1", exam: null, status: "PUBLISHED", snapshot }] } });
    const html = draw(<PublishedResultsPage />);
    expect(linkTo(html, "Print")).toBeDefined();
    expect(linkTo(html, "Correct")).toBeUndefined();
  });
});

describe("locked marks lead to the correction", () => {
  const sheet = {
    year: YEAR, exam: { id: "x2" }, grade: "Grade 2", subject: { id: "mat", titleEn: "Mathematics", titleNe: "गणित" }, student: { id: "s1", name: "Hari Rai", rollNumber: "4" },
    theme: { key: "T1", titleEn: "Numbers", titleNe: "सङ्ख्या", sequence: 1, workingHours: null }, today: "2026-12-24", rows: [score("a", 4)],
    themeRemarks: "", canRecord: true, locked: true, resultAvailable: true, subjectMarked: true, notAttempted: false,
  };
  const book = (audience, t = en) => {
    school({ audience, t });
    return draw(<AssessmentBook sheet={sheet} t={t} onDraftChange={() => {}} onSavingChange={() => {}} onSaved={() => {}} />);
  };
  const marks = (audience, t = en) => {
    school({ audience, t, answers: {
      "/api/cas/internal-exams?": { exams: [{ id: "x2", name: "First Terminal", published: true }], subjects: [] },
      "/api/cas/internal-exams/sheet?": { exam: { id: "x2", published: true }, students: [], subjects: [], entries: {} },
      "/api/cas/students?": [],
    } });
    return draw(<InternalMarkEntryPage />);
  };

  it.each([["the CAS mark book", book, PUBLISHED.CAS], ["the internal mark list", marks, PUBLISHED.INTERNAL]])("in %s", (_, screen, address) => {
    const html = screen("school");
    expect(words(html)).toContain("is published, so");
    expect(linkTo(html, "Correct one student's card")).toBe(address);
    // A teacher can't correct a published mark, and is told who can.
    const teacher = screen("teacher");
    expect(words(teacher)).toContain("Your school can correct one student's card.");
    expect(linkTo(teacher, "Correct one student's card")).toBeUndefined();
    screen("school", ne);
    screen("teacher", ne);
  });
});
