jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@pravyo/db", () => ({ __esModule: true, default: jest.fn() }));
function mockModel() {
  return {
  __esModule: true,
  default: {
    createIndexes: jest.fn(async () => {}), find: jest.fn(), findOne: jest.fn(), findOneAndUpdate: jest.fn(), findById: jest.fn(),
    exists: jest.fn(), distinct: jest.fn(), updateOne: jest.fn(), updateMany: jest.fn(), bulkWrite: jest.fn(), aggregate: jest.fn(async () => []),
  },
  };
}
jest.mock("@pravyo/db/models/cas/CasSubject", () => mockModel());
jest.mock("@pravyo/db/models/cas/InternalExam", () => mockModel());
jest.mock("@pravyo/db/models/cas/InternalExamMark", () => mockModel());
jest.mock("@pravyo/db/models/cas/InternalMarkScheme", () => ({ ...mockModel(), SCHOOL_WIDE_GRADE: "*" }));
jest.mock("@pravyo/cas/lib/shared/casContext", () => ({
  loadAcademicYear: jest.fn(async () => ({ id: "y", yearStart: 2083 })),
  loadGradeSections: jest.fn(async () => []),
  loadSchool: jest.fn(async () => ({ grades: ["Grade 9"] })),
  loadStudents: jest.fn(async () => [{ id: "c".repeat(24), name: "Ram", section: "" }]),
}));
jest.mock("@/models/User", () => mockModel());
jest.mock("@/models/Student", () => mockModel());
jest.mock("@/models/SchoolConfig", () => mockModel());

import mongoose from "mongoose";
import { getServerSession } from "next-auth";
import User from "@/models/User";
import SchoolConfig from "@/models/SchoolConfig";
import CasSubject from "@pravyo/db/models/cas/CasSubject";
import InternalExam from "@pravyo/db/models/cas/InternalExam";
import InternalExamMark from "@pravyo/db/models/cas/InternalExamMark";
import InternalMarkScheme from "@pravyo/db/models/cas/InternalMarkScheme";
import { listExams, loadSheet, saveMarks, unpublishExam, useCurrentScheme as applyCurrentScheme } from "@pravyo/cas/lib/internal-exam/internalExamService";
import InternalExamReport from "@pravyo/db/models/cas/InternalExamReport";
import { GET, PATCH } from "@/app/api/school/subjects/route";

const SCHOOL = "f".repeat(24);
const EXAM = "e".repeat(24);
const MATH = "a".repeat(24);
const COMPUTER = "b".repeat(24);
const RAM = "c".repeat(24);
const admin = { id: SCHOOL, role: "SCHOOL_ADMIN", school: SCHOOL };

const chain = (value) => {
  const query = { then: (ok, fail) => Promise.resolve(value).then(ok, fail) };
  for (const name of ["select", "sort", "collation", "limit", "lean", "session"]) query[name] = () => query;
  return query;
};
const mark = (theory, int) => ({ exam: EXAM, student: RAM, subject: MATH, theory, internal: { INT: int }, absent: false });

let exam;
let subjects;
let marks;
beforeEach(() => {
  exam = { _id: EXAM, school: SCHOOL, academicYear: "y", grade: "Grade 9", name: "First Terminal", publishedAt: null, markScheme: null };
  subjects = [
    { _id: MATH, school: SCHOOL, grade: "Grade 9", code: "M", titleEn: "Mathematics", internalMarks: null },
    { _id: COMPUTER, school: SCHOOL, grade: "Grade 9", code: "C", titleEn: "Computer", internalMarks: null },
  ];
  marks = [];
  for (const model of [CasSubject, InternalExam, InternalExamMark, InternalMarkScheme]) model.createIndexes.mockResolvedValue();
  InternalExam.findOne.mockImplementation(() => chain(exam));
  InternalExam.find.mockImplementation(() => chain([exam]));
  InternalExam.findOneAndUpdate.mockImplementation(() => chain(exam));
  CasSubject.find.mockImplementation(() => chain(subjects));
  CasSubject.findOne.mockImplementation(() => chain(subjects[0]));
  CasSubject.findOneAndUpdate.mockImplementation(() => chain(subjects[0]));
  InternalExamMark.find.mockImplementation(() => chain(marks));
  InternalExamMark.exists.mockImplementation(() => chain(marks.length ? { _id: 1 } : null));
  InternalExamMark.distinct.mockImplementation(async () => (marks.length ? [EXAM] : []));
  InternalMarkScheme.findOne.mockImplementation(() => chain(null));
  InternalMarkScheme.find.mockImplementation(() => chain([]));
  getServerSession.mockResolvedValue({ user: { id: SCHOOL, role: "SCHOOL_ADMIN" } });
  User.findById.mockImplementation(() => chain({ schoolConfig: { minGrade: 9, maxGrade: 10 } }));
  SchoolConfig.findOne.mockImplementation(() => chain(null));
  const Student = jest.requireMock("@/models/Student").default;
  Student.aggregate.mockResolvedValue([]);
  jest.spyOn(jest.requireActual("@pravyo/db/models/TeacherTeachingAssignment").default, "aggregate").mockResolvedValue([]);
  jest.spyOn(jest.requireActual("@pravyo/db/models/cas/CasExamTeacherAssignment").default, "deleteMany").mockResolvedValue({});
  // One step, all or nothing: with a real database in packages/cas/tests.
  jest.spyOn(mongoose.connection, "transaction").mockImplementation((work) => work(null));
  for (const name of ["InternalExamReport", "InternalExamRecord", "InternalActivitySet", "ResultCorrection"]) {
    jest.spyOn(jest.requireActual(`@pravyo/db/models/cas/${name}`).default, "createIndexes").mockResolvedValue();
  }
});

const sheetMarks = async () => Object.fromEntries((await loadSheet(admin, { exam: EXAM })).subjects
  .map(({ titleEn, structure }) => [titleEn, [structure.theoryFullMarks, structure.internalFullMarks]]));

describe("internal exam full marks per subject", () => {
  it("uses 75 + 25 in Grade 9, and 50 + 50 for Computer, in an exam with no marks yet", async () => {
    expect(await sheetMarks()).toEqual({ Mathematics: [75, 25], Computer: [50, 50] });
  });

  it("keeps the earlier full marks in an exam that already had marks, until the school switches it", async () => {
    marks = [mark(40, 20)];
    expect((await sheetMarks()).Mathematics).toEqual([50, 50]);
    expect((await listExams(admin, { academicYear: "y", grade: "Grade 9" })).exams[0].oldSplit).toBe(true);

    await applyCurrentScheme(admin, { exam: EXAM });
    expect(InternalExam.findOneAndUpdate.mock.calls[0][1]).toEqual({ $set: { markScheme: null, subjectDefaults: true } });
    exam.subjectDefaults = true;
    expect((await sheetMarks()).Mathematics).toEqual([75, 25]);
  });

  it("will not switch an exam whose marks do not fit", async () => {
    marks = [mark(40, 30)];
    await expect(applyCurrentScheme(admin, { exam: EXAM })).rejects.toThrow(/INT mark of 30 is above the new 25/);
  });

  it("never changes a published exam", async () => {
    exam.publishedAt = new Date();
    exam.markScheme = { subjects: [{ subject: MATH, structure: { theoryFullMarks: 60, internalFullMarks: 40, fields: [] } }] };
    expect((await sheetMarks()).Mathematics).toEqual([60, 40]);
  });

  it("does not move percentages when an earlier exam is unpublished", async () => {
    marks = [mark(40, 20)];
    exam.publishedAt = new Date();
    exam.markScheme = { subjects: [{ subject: MATH, structure: { theoryFullMarks: 50, internalFullMarks: 50, fields: [] } }] };
    jest.spyOn(InternalExamReport, "find").mockImplementation(() => chain([]));
    jest.spyOn(InternalExamReport, "deleteMany").mockResolvedValue({ deletedCount: 1 });
    await unpublishExam(admin, { exam: EXAM });
    Object.assign(exam, { publishedAt: null, markScheme: null });
    expect((await sheetMarks()).Mathematics).toEqual([50, 50]);
  });

  it("remembers the new full marks with the first mark saved, and checks marks against them", async () => {
    const save = (theory) => saveMarks(admin, { exam: EXAM, entries: [{ student: RAM, subject: MATH, theory }] });
    await expect(save(76)).rejects.toThrow(/cannot be more than 75/);
    expect(InternalExam.updateOne).not.toHaveBeenCalled();
    await save(70);
    expect(InternalExam.updateOne).toHaveBeenCalledWith(expect.anything(), { $set: { subjectDefaults: true } }, expect.anything());
    expect(InternalExamMark.bulkWrite).toHaveBeenCalled();
  });
});

describe("Manage Subjects full marks", () => {
  const patch = (body) => PATCH(new Request("http://localhost/api/school/subjects", { method: "PATCH", body: JSON.stringify({ id: MATH, titleEn: "Mathematics", ...body }) }));

  it("lists what each subject uses", async () => {
    const { data } = await (await GET(new Request("http://localhost/api/school/subjects"))).json();
    expect(data.grades[0].subjects.map((row) => row.marks)).toEqual([
      { theoryFullMarks: 75, internalFullMarks: 25, custom: false },
      { theoryFullMarks: 50, internalFullMarks: 50, custom: false },
    ]);
    expect(data.grades[0].ownMarks).toBe(true);
  });

  it("saves the school's own full marks and leaves them alone otherwise", async () => {
    expect((await patch({ internalMarks: { theoryFullMarks: 60, internalFullMarks: 40 } })).status).toBe(200);
    expect(CasSubject.findOneAndUpdate.mock.calls[0][1].$set.internalMarks).toEqual({ theoryFullMarks: 60, internalFullMarks: 40 });
    await patch({});
    expect(CasSubject.findOneAndUpdate.mock.calls[1][1].$set).not.toHaveProperty("internalMarks");
  });

  it("leaves a subject out of the GPA only when the school says so", async () => {
    await patch({ creditHours: "", countsInGpa: false });
    expect(CasSubject.findOneAndUpdate.mock.calls[0][1].$set.countsInGpa).toBe(false);
    await patch({ creditHours: 4 });
    expect(CasSubject.findOneAndUpdate.mock.calls[1][1].$set).not.toHaveProperty("countsInGpa");

    subjects[1].countsInGpa = false;
    const { data } = await (await GET(new Request("http://localhost/api/school/subjects"))).json();
    expect(data.grades[0].subjects.map((row) => row.countsInGpa)).toEqual([true, false]);
  });

  it("refuses full marks below marks already entered", async () => {
    marks = [mark(45, 20)];
    const response = await patch({ internalMarks: { theoryFullMarks: 40, internalFullMarks: 60 } });
    expect(response.status).toBe(409);
    expect((await response.json()).message).toMatch(/theory mark of 45 is above the new 40/);
    expect(CasSubject.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it("allows a subject with no exam at all", async () => {
    subjects[0].grade = "Grade 1";
    expect((await patch({ examined: false, internalExamined: false })).status).toBe(200);
    expect(CasSubject.findOneAndUpdate.mock.calls[0][1].$set).toMatchObject({ examined: false, internalExamined: false });
  });

  it("does not take full marks for Grades 11 and 12 yet", async () => {
    subjects[0].grade = "Grade 11";
    await patch({ internalMarks: { theoryFullMarks: 60, internalFullMarks: 40 } });
    expect(CasSubject.findOneAndUpdate.mock.calls[0][1].$set).not.toHaveProperty("internalMarks");
  });
});
