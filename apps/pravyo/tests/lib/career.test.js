import { cleanCareerInput, dreamWords, plannedSteps } from "@/lib/students/career";
import { nextSteps, schoolsInOrder, skillsWithProof } from "@/lib/portfolio/careerPage";

const key = (kind) => `${kind}:${"a".repeat(24)}`;

it("asks a question that fits the grade", () => {
  expect(dreamWords("Nursery").label).toBe("I enjoy");
  expect(dreamWords("Grade 5").label).toBe("I enjoy");
  expect(dreamWords("Grade 7").label).toBe("I am curious about");
  expect(dreamWords("Grade 10").label).toBe("I want to become");
  expect(dreamWords("", { lifelong: true }).label).toBe("I want to become");
});

it("plans only what is still ahead", () => {
  const fields = (grade, extra) => plannedSteps(grade, extra).map(([field]) => field);
  expect(fields("Grade 4")).toEqual([]);
  expect(fields("Grade 8")).toEqual(["after10", "after12"]);
  expect(fields("Grade 11")).toEqual(["after12"]);
  expect(fields("Grade 10", { lifelong: true })).toEqual([]);
});

it("changes only what was sent", () => {
  expect(cleanCareerInput({ dreams: [" Writer ", "Writer", ""] })).toEqual({ value: { dreams: ["Writer"] } });
  expect(cleanCareerInput({ best: [key("entry"), key("writing")] }).value).toEqual({ best: [key("entry"), key("writing")] });
  expect(cleanCareerInput({ visibility: "PUBLIC" }).error).toBeTruthy();
  expect(cleanCareerInput({ dreams: ["a", "b", "c", "d"] }).error).toBeTruthy();
  expect(cleanCareerInput({ best: ["entry:x"] }).error).toBeTruthy();
  expect(cleanCareerInput({ best: [1, 2, 3, 4].map((n) => `entry:${String(n).repeat(24)}`) }).error).toBeTruthy();
});

it("shows a skill with the work and the teacher behind it", () => {
  const [drawing, singing] = skillsWithProof([
    { kind: "SKILL", title: "Singing", text: "In the choir", skills: [] },
    { kind: "PROJECT", title: "Garden", skills: ["Drawing"], byTeacher: true, verifiedBy: "Maya" },
    { kind: "LEADERSHIP", title: "Poster leader", skills: ["drawing"] },
  ]);
  expect(drawing).toMatchObject({ name: "Drawing", proof: ["Garden", "Poster leader"], teachers: ["Maya"] });
  expect(singing).toMatchObject({ name: "Singing", proof: [], text: "In the choir" });
});

it("joins the years at one school, newest first", () => {
  const year = (school, grade, academicYearStart, extra = {}) => ({ school, grade, academicYearStart, schoolNameSnapshot: school, ...extra });
  expect(schoolsInOrder([year("A", "Grade 4", 2020), year("A", "Grade 5", 2021), year("B", "Grade 6", 2022, { status: "CURRENT" })])).toMatchObject([
    { name: "B", firstGrade: "Grade 6", lastGrade: "Grade 6", current: true },
    { name: "A", firstGrade: "Grade 4", lastGrade: "Grade 5", current: false },
  ]);
});

it("offers two next steps at most, and a teacher's words first", () => {
  const empty = { grade: "Grade 8", dreams: [], bio: "", roles: [], projects: [], recommendations: [], education: [] };
  expect(nextSteps(empty, { waiting: 1 }).map((step) => step.href)).toEqual(["recommendations", "direction"]);
  const full = { ...empty, dreams: ["Writer"], bio: "Hi", roles: [{}], projects: [{}] };
  expect(nextSteps(full)).toEqual([]);
  expect(nextSteps({ ...full, education: [{}] })).toHaveLength(1);
  expect(nextSteps({ ...full, education: [{}] }, { asked: true })).toEqual([]);
});
