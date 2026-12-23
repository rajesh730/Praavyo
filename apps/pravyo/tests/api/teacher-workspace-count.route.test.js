// Internal Exam marks wait only in grades that have students.
jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@pravyo/db/teacherMemberships", () => ({ isActiveTeacherMember: jest.fn().mockResolvedValue(true), activeSchoolsForTeacher: jest.fn().mockResolvedValue([]) }));

import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import { GET } from "@/app/api/teacher/workspace/route";

const chain = (value) => {
  const query = { then: (ok, no) => Promise.resolve(value).then(ok, no) };
  for (const step of ["select", "sort", "lean"]) query[step] = () => query;
  return query;
};

it("does not count a grade without students", async () => {
  getServerSession.mockResolvedValue({ user: { id: "t1", role: "TEACHER", schoolId: "s1" } });
  const rows = {
    TeacherTeachingAssignment: [{ _id: "a", grade: "Grade 4", assignmentType: "SUBJECT_TEACHER", subject: "m" }, { _id: "b", grade: "Grade 6", assignmentType: "SUBJECT_TEACHER", subject: "m" }],
    InternalExam: [{ grade: "Grade 4" }, { grade: "Grade 4" }, { grade: "Grade 6" }],
    CasSubject: [{ _id: "m", titleEn: "Maths" }],
    Student: [{ _id: "x", name: "Asha", grade: "6" }],
  };
  for (const [name, model] of Object.entries(mongoose.models)) {
    jest.spyOn(model, "find").mockImplementation(() => chain(rows[name] || []));
    jest.spyOn(model, "findOne").mockImplementation(() => chain({ _id: "y" }));
    jest.spyOn(model, "findById").mockImplementation(() => chain({ _id: "t1", name: "Sita" }));
  }
  const { data } = await (await GET(new Request("http://localhost/api/teacher/workspace"), {})).json();
  expect(data.internalOpen).toBe(1);
});
