// The Publish results page's rules: what it sends for CAS and for the Internal
// Exam, and what happens when one grade of several is refused.
import { examPublishingAction, examPublishingQuery, examUpdateInput, notAttemptedInput } from "@pravyo/cas/lib/validation/casValidation";
import { PUBLISH_KINDS, markPublished, publishEach, stillMissing } from "@pravyo/cas/lib/client/publishGrades";

const id = (letter) => letter.repeat(24);
const line = { grade: "Grade 2", exam: id("e"), state: "READY", total: 40, published: 0, toPublish: 40, missingMarks: 0, subjects: [], needsCreditHours: [] };
const exam = { id: id("e"), name: "First Terminal", academicYear: id("a"), issueDate: "" };
const asked = (path) => Object.fromEntries(new URL(path, "http://localhost").searchParams);

it("takes a student just marked Didn't attempt off the missing list at once", () => {
  const rows = [{ student: "s1", subject: "nep" }, { student: "s1", subject: "mat" }, { student: "s2", subject: "nep" }];
  expect(stillMissing(rows, { student: "s1", subjects: ["nep"] })).toEqual([rows[1], rows[2]]);
  expect(stillMissing(rows, { student: "s1", subjects: ["nep", "mat"] })).toEqual([rows[2]]);
  expect(stillMissing(rows, null)).toEqual(rows);
  expect(stillMissing(undefined, null)).toEqual([]);
});

describe("CAS", () => {
  const cas = PUBLISH_KINDS.CAS;

  it("asks for one exam's grades, or the year's current exam", () => {
    expect(examPublishingQuery.parse(asked(cas.overview({ exam: exam.id, academicYear: exam.academicYear })))).toEqual({ exam: exam.id });
    expect(examPublishingQuery.parse(asked(cas.overview({ exam: "", academicYear: exam.academicYear })))).toEqual({ academicYear: exam.academicYear });
  });

  it("sends what the server accepts", () => {
    expect(examPublishingQuery.parse(asked(cas.check(line, exam)))).toEqual({ academicYear: exam.academicYear, grade: "Grade 2", exam: line.exam });
    const [path, { method, body }] = cas.publish(line, exam);
    expect([path, method]).toEqual(["/api/cas/results/exam-publishing", "POST"]);
    expect(examPublishingAction.parse(body)).toMatchObject({ grade: "Grade 2", exam: line.exam, action: "publish", publishAnyway: false });
    expect(examPublishingAction.parse(cas.publish(line, exam, { partly: true })[1].body).publishAnyway).toBe(true);
    expect(examPublishingAction.parse(cas.unpublish(line, exam)[1].body).action).toBe("unpublish");
    expect(cas.remind(line, exam)).toEqual(["/api/cas/results/remind", { method: "POST", body: { academicYear: exam.academicYear, exam: line.exam, grade: "Grade 2" } }]);
  });

  it("saves NG and the issue date with the school's own API", () => {
    const [path, { method, body }] = cas.notAttempted(line, exam, { student: id("b"), subjects: [id("c")], notAttempted: true });
    expect([path, method]).toEqual(["/api/cas/not-attempted", "POST"]);
    expect(notAttemptedInput.parse(body)).toMatchObject({ grade: "Grade 2", student: id("b"), subjects: [id("c")], notAttempted: true });
    const [datePath, date] = cas.issueDate(exam, "2083/09/10");
    expect([datePath, date.method]).toEqual(["/api/cas/exams", "PATCH"]);
    expect(examUpdateInput.parse(date.body)).toMatchObject({ exam: exam.id, name: "First Terminal", issueDate: "2083/09/10" });
  });
});

describe("Internal Exam", () => {
  const internal = PUBLISH_KINDS.INTERNAL;
  // Every grade has its own copy of an internal exam, so each line names its own.
  const copy = { ...line, exam: id("f") };

  it("works on the grade's own copy of the exam", () => {
    expect(internal.overview({ exam: exam.id, academicYear: exam.academicYear })).toBe(`/api/cas/internal-exams/publish?exam=${exam.id}`);
    expect(asked(internal.check(copy, exam))).toEqual({ exam: copy.exam, grade: "Grade 2" });
    expect(internal.publish(copy, exam)).toEqual(["/api/cas/internal-exams/publish", { method: "POST", body: { exam: copy.exam, publish: true } }]);
    expect(internal.unpublish(copy, exam)).toEqual(["/api/cas/internal-exams/publish", { method: "POST", body: { exam: copy.exam, publish: false } }]);
    expect(internal.remind(copy, exam)).toEqual(["/api/cas/internal-exams/remind", { method: "POST", body: { exam: copy.exam, grade: "Grade 2" } }]);
  });

  it("saves NG as the exam not attempted, and the issue date for every grade", () => {
    expect(internal.notAttempted(copy, exam, { student: id("b"), subjects: [id("c"), id("d")], notAttempted: true })).toEqual(["/api/cas/internal-exams/marks", {
      method: "PUT",
      body: { exam: copy.exam, entries: [{ student: id("b"), subject: id("c"), absent: true }, { student: id("b"), subject: id("d"), absent: true }] },
    }]);
    expect(internal.issueDate(exam, "2083/09/10")).toEqual(["/api/cas/internal-exams", { method: "PATCH", body: { id: exam.id, issueDate: "2083/09/10" } }]);
  });
});

describe("the way to a published card", () => {
  it("opens the grade's cards, or one student's", () => {
    for (const { screens } of Object.values(PUBLISH_KINDS)) {
      const student = (choices) => Object.entries(choices).find(([key]) => key.endsWith("-published:student"))[1];
      expect(student(screens.published(line).choices)).toBe("");
      expect(student(screens.published(line, id("b")).choices)).toBe(id("b"));
    }
  });

  it("corrects one card by its own address", () => {
    expect(PUBLISH_KINDS.CAS.screens.correct(id("r"))).toBe(`/school/cas/published-results/correct?report=${id("r")}`);
    expect(PUBLISH_KINDS.INTERNAL.screens.correct(id("r"))).toBe(`/school/internal-exam/published-results/correct?report=${id("r")}`);
  });
});

describe("publishing several grades", () => {
  const grade = (name) => ({ ...line, grade: name });

  it("goes on after a grade is refused, and keeps the reason with that grade", async () => {
    const steps = [];
    const send = async ({ grade: name }) => (name === "Grade 2" ? { ok: false, error: "2 marks are still missing." } : { ok: true });
    const result = await publishEach([grade("Grade 1"), grade("Grade 2"), grade("Grade 3")], send, (step) => steps.push(step));
    expect(result).toEqual({ published: ["Grade 1", "Grade 3"], refused: { "Grade 2": "2 marks are still missing." } });
    expect(steps).toEqual([
      { grade: "Grade 1", place: 1, of: 3 }, { grade: "Grade 2", place: 2, of: 3 }, { grade: "Grade 3", place: 3, of: 3 },
    ]);
  });

  it("never sends two grades at once", async () => {
    let open = 0;
    let most = 0;
    await publishEach([grade("Grade 1"), grade("Grade 2")], async () => {
      open += 1;
      most = Math.max(most, open);
      await new Promise((resolve) => { setTimeout(resolve, 5); });
      open -= 1;
      return { ok: true };
    }, () => {});
    expect(most).toBe(1);
  });

  it("shows a published grade as published before the fresh copy arrives", () => {
    const after = markPublished({ exam, exams: [], grades: [grade("Grade 1"), { ...grade("Grade 2"), state: "MISSING" }] }, ["Grade 1"]);
    expect(after.grades.map(({ state, published, toPublish }) => [state, published, toPublish])).toEqual([["PUBLISHED", 40, 0], ["MISSING", 0, 40]]);
  });
});
