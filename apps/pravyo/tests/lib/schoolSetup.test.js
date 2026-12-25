// Settings > Sections and Subjects: one short row for each thing, nothing about what is not there.
import { GradeSections } from "@/components/school/SectionManager";
import { SubjectTable } from "@/components/school/SubjectManager";
import { actions, draw, words } from "../helpers/drawnScreen";

const none = () => {};

describe("the sections of a grade", () => {
  const row = (sections, counts = {}) => draw(<GradeSections grade="Grade 4" sections={sections} counts={counts} onAdd={none} onRename={none} onDelete={none} />);

  it("is one line while there are none", () => {
    expect(words(row([]))).toBe("Grade 4 Add section");
    // The box to type in opens with the button, so ten grades are not ten empty boxes.
    expect(row([])).not.toContain("<input");
  });

  it("names each section with its students, and keeps its actions together", () => {
    const html = row(["A", "B"], { A: 12, B: 1 });
    expect(words(html)).toBe("Grade 4 Add section A 12 students B 1 student");
    expect(html).toContain('aria-label="Options for section A"');
    expect(html).not.toMatch(/aria-label="(Rename|Delete)/);
  });

  it("does not count nobody", () => {
    expect(words(row(["C"]))).toBe("Grade 4 Add section C");
  });
});

describe("the subjects of a grade", () => {
  const maths = { id: "m", titleEn: "Mathematics", titleNe: "गणित", code: "MATH", creditHours: 5, countsInGpa: true, kind: "COMPULSORY", sections: [], teachers: 2, internalExamined: true, examined: true };
  const music = { ...maths, id: "u", titleEn: "Music", titleNe: "", teachers: 0, internalExamined: false, examined: false };
  const table = (subjects, sections = []) => draw(
    <SubjectTable grade={{ grade: "Grade 4", cas: true, sections }} subjects={subjects} needsHours={new Set()} onFlip={none} onEdit={none} onDelete={none} />,
  );

  it("leaves sections out when the grade has none", () => {
    expect(words(table([maths]))).not.toMatch(/Section/i);
    expect(words(table([maths], ["A", "B"]))).toContain("All sections");
    expect(words(table([{ ...maths, sections: ["A"] }], ["A", "B"]))).toMatch(/Sections.* A /);
  });

  it("says when nobody teaches a subject, instead of 0", () => {
    const text = words(table([music]));
    expect(text).toContain("No teacher yet");
    expect(text).not.toMatch(/ 0( |$)/);
  });

  it("can be changed from its row", () => {
    const html = table([maths]);
    expect(html).toContain('aria-label="Edit Mathematics"');
    expect(html).toContain('aria-label="CAS exam for Mathematics"');
    expect(actions(html).filter((name) => /On|Off/.test(name))).toEqual(["On", "On"]);
  });
});
