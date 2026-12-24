// "Didn't attempt" in CAS: the school and the subject teacher say it through
// their own API, open screens refresh, and the student list knows about it.
jest.mock("@pravyo/cas/lib/http/casAccess", () => ({
  ...jest.requireActual("@pravyo/cas/lib/http/casAccess"), getActor: jest.fn(),
}));
jest.mock("@pravyo/cas/lib/assessment/casSheetService", () => ({ setNotAttempted: jest.fn(), examMarkProgress: jest.fn() }));
jest.mock("@pravyo/cas/lib/shared/casContext", () => ({
  loadAcademicYear: jest.fn(async () => ({ id: "y", yearStart: 2083 })),
  loadGradeSections: jest.fn(async () => []),
  loadStudents: jest.fn(async () => [{ id: "ram", name: "Ram" }, { id: "sita", name: "Sita" }]),
}));
jest.mock("@pravyo/cas/lib/exams/casTeacherAssignmentService", () => ({ assertTeacherGradeAssignment: jest.fn() }));
jest.mock("@pravyo/db/models/cas/CasSubject", () => ({
  __esModule: true, default: { findOne: () => ({ select: () => ({ lean: async () => ({ kind: "COMPULSORY", sections: [] }) }) }) },
}));
jest.mock("@/lib/infrastructure/realtimeBus", () => ({ publishRealtimeEvent: jest.fn() }));

import { getActor } from "@pravyo/cas/lib/http/casAccess";
import { examMarkProgress, setNotAttempted } from "@pravyo/cas/lib/assessment/casSheetService";
import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";
import { POST as schoolPost } from "@/app/api/cas/not-attempted/route";
import { POST as teacherPost } from "@/app/api/teacher/exams/cas/not-attempted/route";
import { GET as students } from "@/app/api/cas/students/route";

const ID = "a".repeat(24);
const school = { id: "s1", role: "SCHOOL_ADMIN", school: "s1" };
const teacher = { id: "t1", role: "TEACHER", school: "s1" };
const body = { academicYear: "y", exam: "e", grade: "Grade 3", student: "ram", subjects: ["english", "maths"], notAttempted: true };
const post = (route) => route(new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) }), {});

describe("CAS: didn't attempt", () => {
  beforeEach(() => setNotAttempted.mockResolvedValue({ ...body, changed: 2 }));

  it.each([["school", schoolPost, school], ["teacher", teacherPost, teacher]])("is saved by the %s and refreshes every open screen", async (_name, route, actor) => {
    getActor.mockResolvedValue(actor);
    const response = await post(route);
    expect(response.status).toBe(200);
    expect((await response.json()).data.changed).toBe(2);
    expect(setNotAttempted).toHaveBeenCalledWith(actor, body);
    expect(publishRealtimeEvent.mock.calls).toEqual(["english", "maths"].map((subject) => [
      "cas-assessment:s1", { type: "CAS_ASSESSMENT_CHANGED", exam: "e", grade: "Grade 3", subject, student: "ram" },
    ]));
  });

  it("keeps the two areas apart", async () => {
    getActor.mockResolvedValue(teacher);
    expect((await post(schoolPost)).status).toBe(403);
    getActor.mockResolvedValue(school);
    expect((await post(teacherPost)).status).toBe(403);
    expect(setNotAttempted).not.toHaveBeenCalled();
  });

  it("tells the student list who did not attempt the subject", async () => {
    getActor.mockResolvedValue(school);
    examMarkProgress.mockResolvedValue({ total: 5, assessedFor: () => 0, notAttemptedFor: (id) => id === "ram" });
    const response = await students(new Request(`http://localhost/api/cas/students?grade=Grade 3&academicYear=y&subject=${ID}&exam=${ID}`), {});
    expect((await response.json()).data.map((row) => row.markProgress)).toEqual([
      { assessed: 0, total: 5, notAttempted: true }, { assessed: 0, total: 5, notAttempted: false },
    ]);
  });
});
