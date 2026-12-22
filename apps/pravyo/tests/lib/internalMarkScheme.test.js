import {
  defaultSubjectSplit, entryConflicts, hasSubjectSplit, splitStructure, structureProblems, subjectSplit,
} from "@pravyo/core/internalMarkScheme";
import { subjectUpdateInput } from "@pravyo/cas/lib/validation/casValidation";

const split = (theoryFullMarks, internalFullMarks) => ({ theoryFullMarks, internalFullMarks });

describe("a subject's theory and practical full marks", () => {
  it("starts Grades 9 and 10 at 75 + 25, and Computer at 50 + 50", () => {
    expect(defaultSubjectSplit({ grade: "Grade 9", titleEn: "Mathematics" })).toEqual(split(75, 25));
    expect(defaultSubjectSplit({ grade: "Grade 10", titleEn: "English" })).toEqual(split(75, 25));
    expect(defaultSubjectSplit({ grade: "Grade 10", titleEn: "Computer Science" })).toEqual(split(50, 50));
    expect(defaultSubjectSplit({ grade: "Grade 9", titleEn: "Optional II", titleNe: "कम्प्युटर विज्ञान" })).toEqual(split(50, 50));
    expect(defaultSubjectSplit({ grade: "Grade 9", titleEn: "Compulsory Maths" })).toEqual(split(75, 25));
  });

  it("leaves every other grade on the school's structure, and Grades 11-12 out", () => {
    for (const grade of ["Nursery", "Grade 1", "Grade 8", "Grade 11", "Grade 12"]) {
      expect(defaultSubjectSplit({ grade, titleEn: "Computer" })).toBeNull();
    }
    expect(["Nursery", "Grade 1", "Grade 10"].every(hasSubjectSplit)).toBe(true);
    expect(["Grade 11", "Grade 12"].some(hasSubjectSplit)).toBe(false);
  });

  it("prefers what the school saved, and skips defaults for marks typed before them", () => {
    const saved = { grade: "Grade 9", titleEn: "Science", internalMarks: split(60, 40) };
    expect(subjectSplit(saved)).toEqual(split(60, 40));
    expect(subjectSplit(saved, { withDefault: false })).toEqual(split(60, 40));
    expect(subjectSplit({ ...saved, internalMarks: null }, { withDefault: false })).toBeNull();
  });

  it("shares the school's internal fields over the subject's own INT marks", () => {
    const base = { ...split(50, 50), fields: [{ id: "ftest", name: "Class Test", fullMarks: 20 }, { id: "fproj", name: "Project", fullMarks: 30 }] };
    const small = splitStructure(base, split(75, 25));
    expect(small).toEqual({ ...split(75, 25), fields: [{ id: "ftest", name: "Class Test", fullMarks: 10 }, { id: "fproj", name: "Project", fullMarks: 15 }] });
    expect(splitStructure(base, split(50, 50))).toEqual(base);
    expect(splitStructure(base, split(100, 0)).fields).toEqual([]);

    const thirds = { ...split(50, 30), fields: ["fone", "ftwo", "fsix"].map((id) => ({ id, name: id, fullMarks: 10 })) };
    expect(structureProblems(splitStructure(thirds, split(75, 25)))).toEqual([]);
    expect(entryConflicts(small, { theory: 70, internal: { ftest: 12 } })).toHaveLength(1);
  });

  it("accepts only usable full marks", () => {
    const parse = (internalMarks) => subjectUpdateInput.safeParse({ subject: "a".repeat(24), internalMarks }).success;
    expect(parse(split(75, 25))).toBe(true);
    expect(parse(split(100, 0))).toBe(true);
    expect(parse(null)).toBe(true);
    expect(parse(split(0, 0))).toBe(false);
    expect(parse(split(900, 200))).toBe(false);
    expect(parse(split("75", 25))).toBe(false);
  });
});
