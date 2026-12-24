import { renderToStaticMarkup } from "react-dom/server";
import { FinalSummaryTable } from "@pravyo/cas/components/result/ResultTables";
import InternalGradingScale from "@pravyo/cas/components/internal-exam/InternalGradingScale";

const t = (en) => en;
const draw = (element) => renderToStaticMarkup(element).replace(/&#x27;/g, "'").replace(/&quot;/g, '"');

describe("result summary table", () => {
  const maths = { titleEn: "Mathematics", achievement: 80, grade: "A", gradePoint: 3.6, creditHours: 5, weightedGradePoint: 18 };
  const summary = (subjects, over = {}) => draw(<FinalSummaryTable t={t} studentName="Ram" result={{ subjects, gpa: 3.6, totalCreditHours: 5, totalWeightedGradePoints: 18, ...over }} />);

  it("shows the GPA as a number, without a letter", () => {
    const html = summary([maths], { overallGrade: "B+" });
    expect(html).toContain("3.60");
    expect(html).not.toContain("B+");
  });

  it("says a subject wasn't attempted instead of 'Not assessed'", () => {
    const html = summary([maths, { titleEn: "Nepali", achievement: null, grade: "NG", gradePoint: null, creditHours: 5, notAttempted: true }], { gpa: null });
    expect(html).toContain("Didn't attempt");
    expect(html).not.toContain("Not assessed");
  });

  it("asks for credit hours only when the subject counts in the GPA", () => {
    const computer = { titleEn: "Computer", achievement: 90, grade: "A+", gradePoint: 4, creditHours: null };
    expect(summary([maths, { ...computer, countsInGpa: false }])).toContain("Not counted");
    expect(summary([maths, { ...computer, countsInGpa: false }])).not.toContain("Not set");
    expect(summary([maths, computer])).toContain("Not set");
  });
});

it("says NG has no grade point on the internal exam's grading scale", () => {
  const html = draw(<InternalGradingScale t={t} />);
  expect(html).toContain('NG has no grade point: the GPA shows "-" until every subject has a grade.');
  expect(html).not.toContain("counts in the GPA");
});
