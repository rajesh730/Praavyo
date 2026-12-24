// A "Marks to enter" alert opens the teacher's mark sheet on its own grade,
// exam and subject, whatever the screen remembered from before.
jest.mock("@pravyo/cas/components/assessment/AssessmentPage", () => ({ __esModule: true, default: () => <Remembered prefix="cas-assessment" names={["grade", "exam", "subject", "student", "theme"]} /> }));
jest.mock("@pravyo/cas/components/internal-exam/InternalMarkEntryPage", () => ({ __esModule: true, default: () => <Remembered prefix="internal-exam" names={["grade", "exam", "section"]} /> }));

import { renderToStaticMarkup } from "react-dom/server";
import { clearRememberedState, rememberValue, useRememberedState } from "@pravyo/ui/rememberedState";
import CasPage from "@/app/teacher/exams/cas/page";
import InternalPage from "@/app/teacher/exams/internal/page";

function Remembered({ prefix, names }) {
  return names.map((name) => <Value key={name} name={`${prefix}:${name}`} />);
}
function Value({ name }) {
  const [value] = useRememberedState(name, "none");
  return `[${name}=${value}]`;
}
const open = async (Page, query) => renderToStaticMarkup(await Page({ searchParams: Promise.resolve(query) }));

describe("a mark sheet opened from an alert", () => {
  beforeEach(() => {
    global.window = {};
    clearRememberedState();
    rememberValue("cas-assessment:grade", "Grade 5");
    rememberValue("cas-assessment:student", "ram");
    rememberValue("internal-exam:grade", "Grade 9");
  });
  afterEach(() => { delete global.window; });

  it("shows CAS marks for the grade, exam and subject in the link", async () => {
    expect(await open(CasPage, { grade: "Grade 2", exam: "e1", subject: "mat" }))
      .toBe("[cas-assessment:grade=Grade 2][cas-assessment:exam=e1][cas-assessment:subject=mat][cas-assessment:student=][cas-assessment:theme=]");
  });

  it("shows internal exam marks for the grade and exam in the link", async () => {
    expect(await open(InternalPage, { grade: "Grade 2", exam: "e1" })).toBe("[internal-exam:grade=Grade 2][internal-exam:exam=e1][internal-exam:section=]");
  });

  it("keeps what the screen remembered when it is opened from the menu", async () => {
    expect(await open(CasPage, {})).toContain("[cas-assessment:grade=Grade 5]");
    expect(await open(InternalPage, {})).toContain("[internal-exam:grade=Grade 9]");
  });
});
