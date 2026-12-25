jest.mock("next-auth/react", () => ({ useSession: jest.fn(() => ({ data: { user: { role: "TEACHER" } } })) }));
import { renderToStaticMarkup } from "react-dom/server";
import { gradeRangeText } from "@/lib/academics/gradeRange";
import { ProgramStatus } from "@/components/programs/ProgramList";
import ProgramCountdown from "@/components/programs/ProgramCountdown";
import ExamsTab from "@/components/teacher/workspace/ExamsTab";

it("shortens a run of grades", () => {
  const grades = Array.from({ length: 10 }, (_, i) => `Grade ${i + 1}`);
  expect(gradeRangeText(grades)).toBe("Grades 1–10");
  expect(gradeRangeText(["Grade 7", "Grade 3", "Grade 2", "Grade 1"])).toBe("Grades 1–3, Grade 7");
  expect(gradeRangeText(["Nursery", "LKG", "UKG", "Grade 1"])).toBe("Nursery–Grade 1");
  expect(gradeRangeText(["Grade 4", "Grade 5"])).toBe("Grades 4–5");
  expect(gradeRangeText(["Nursery", "LKG"])).toBe("Nursery, LKG");
  expect(gradeRangeText([])).toBe("");
  expect(gradeRangeText(undefined)).toBe("");
});

it("shows one status for a program", () => {
  const draw = (stage, date) => renderToStaticMarkup(<><ProgramStatus program={{ stage, date }} /><ProgramCountdown date={date} /></>);
  const past = new Date(Date.now() - 3 * 86400000).toISOString();
  const next = new Date(Date.now() + 3 * 86400000).toISOString();
  expect(draw("OPEN", past)).toContain("Finished");
  expect(draw("OPEN", past)).not.toContain("Taking names");
  expect(draw("PUBLISHED", past)).not.toContain("Finished");
  expect(draw("OPEN", next)).toContain("Taking names");
  expect(draw("OPEN", next)).toContain("to go");
});

it("keeps the Exams chooser to name, grades and what is open", () => {
  const html = renderToStaticMarkup(<ExamsTab workspace={{ examAccess: [], internalOpen: 1 }} />);
  expect(html).toContain("1 subject open for marks");
  expect(html).not.toContain("question papers");
});
