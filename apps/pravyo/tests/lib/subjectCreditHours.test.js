import { renderToStaticMarkup } from "react-dom/server";
import { useCas } from "@pravyo/cas/components/layout/CasLayout";
import { useCasQuery } from "@pravyo/cas/lib/client/useCas";
import { CreditHoursField, SubjectName, creditHoursToAdd } from "@/components/school/SubjectManager";
import CurriculumPage from "@/app/school/cas/curriculum/page";

jest.mock("@pravyo/cas/components/layout/CasLayout", () => ({ useCas: jest.fn() }));
jest.mock("@pravyo/cas/lib/client/useCas", () => ({
  useCasQuery: jest.fn(),
  useCasMutation: () => ({ run: jest.fn(), pending: false, error: "", success: "", setError: jest.fn(), setSuccess: jest.fn() }),
}));

const subject = (id, titleEn, creditHours, over) => ({ id, code: id.toUpperCase(), titleEn, titleNe: "", creditHours, countsInGpa: true, examined: true, internalExamined: true, kind: "COMPULSORY", ...over });
const maths = subject("mat", "Mathematics", 5);
const computer = subject("com", "Computer", null);

describe("credit hours in Subjects", () => {
  const toAdd = (grade, subjects, cas = true) => [...creditHoursToAdd({ grade, cas, subjects })];

  it("asks for every counted CAS subject from Grade 1 to 5", () => {
    expect(toAdd("Grade 2", [computer])).toEqual(["com"]);
    expect(toAdd("Grade 2", [maths, computer])).toEqual(["com"]);
    expect(toAdd("Grade 2", [maths, { ...computer, countsInGpa: false }])).toEqual([]);
    expect(toAdd("Grade 2", [maths, { ...computer, examined: false, internalExamined: false }])).toEqual([]);
  });

  it("asks in other grades only when some subjects already have them", () => {
    const written = { examined: false };
    expect(toAdd("Grade 8", [subject("mat", "Mathematics", null, written), { ...computer, ...written }], false)).toEqual([]);
    expect(toAdd("Grade 8", [{ ...maths, ...written }, { ...computer, ...written }], false)).toEqual(["com"]);
  });

  it("shows the hours, that a subject isn't counted, or what is still to add", () => {
    const name = (row, needsHours = false) => renderToStaticMarkup(<SubjectName subject={row} needsHours={needsHours} onEdit={() => {}} />);
    expect(name(maths)).toContain("5 credit hours");
    expect(name({ ...computer, countsInGpa: false })).toContain("Not counted in GPA");
    expect(name(computer, true)).toMatch(/<button[^>]*>Add credit hours<\/button>/);
    expect(name(computer)).not.toMatch(/credit hours|Not counted/);
  });

  it("lets the school choose Not counted in GPA instead of typing the hours", () => {
    const field = (form) => renderToStaticMarkup(<CreditHoursField form={form} onChange={() => {}} />);
    const counted = field({ creditHours: 5, countsInGpa: true });
    expect(counted).toMatch(/<input[^>]*type="number"[^>]*value="5"/);
    expect(counted).not.toMatch(/disabled|checked/);
    const extra = field({ creditHours: "", countsInGpa: false });
    expect(extra).toMatch(/<input[^>]*type="number"[^>]*disabled/);
    expect(extra).toMatch(/<input[^>]*type="checkbox"[^>]*checked[^>]*>\s*Not counted in GPA/);
  });
});

describe("credit hours on the Curriculum screen", () => {
  function draw(grade, rows) {
    useCas.mockReturnValue({ school: { grades: [grade] }, actor: { role: "SCHOOL_ADMIN" }, t: (en) => en, lang: "en" });
    useCasQuery.mockImplementation((path) => ({
      data: path?.startsWith("/api/cas/curriculum?") ? rows.map((row) => ({ ...row, themes: [], outcomes: [] })) : null,
      loading: false, error: "", reload: () => {},
    }));
    return renderToStaticMarkup(<CurriculumPage />);
  }

  it("asks for missing hours, unless the subject isn't counted", () => {
    expect(draw("Grade 1", [computer, maths])).toContain("Add credit hours");
    expect(draw("Grade 1", [maths, computer])).toContain("5 credit hours");
    const extra = draw("Grade 1", [{ ...computer, countsInGpa: false }, maths]);
    expect(extra).toContain("Not counted in GPA");
    expect(extra).not.toMatch(/Add credit hours|left out of GPA/);
  });

  it("asks a pre-primary class nothing when it uses no credit hours", () => {
    expect(draw("UKG", [computer])).not.toMatch(/credit hours|GPA/i);
  });
});
