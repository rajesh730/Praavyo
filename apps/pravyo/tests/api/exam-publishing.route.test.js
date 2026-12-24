// The Publish results page's own addresses, for CAS and the Internal Exam:
// school only, and both say who was already reminded today.
jest.mock("@pravyo/cas/lib/http/casAccess", () => ({
  ...jest.requireActual("@pravyo/cas/lib/http/casAccess"), getActor: jest.fn(),
}));
jest.mock("@pravyo/cas/lib/report/casReportService", () => ({ loadExamPublishing: jest.fn(), changeExamPublishing: jest.fn() }));
jest.mock("@pravyo/cas/lib/internal-exam/internalExamService", () => ({ loadPublishing: jest.fn(), publishExam: jest.fn(), unpublishExam: jest.fn() }));
jest.mock("@/lib/exams/publishTracking", () => ({ trackResultPublishing: jest.fn() }));
jest.mock("@/lib/exams/marksReminder", () => ({
  withReminders: jest.fn(async (_actor, kind, data) => ({ ...data, remindersOf: kind })),
  remindTeachers: jest.fn(async ({ kind, check }) => ({ reminded: [`${kind} ${check.grade}`], already: [] })),
}));

import { getActor } from "@pravyo/cas/lib/http/casAccess";
import { loadExamPublishing } from "@pravyo/cas/lib/report/casReportService";
import { loadPublishing } from "@pravyo/cas/lib/internal-exam/internalExamService";
import { remindTeachers } from "@/lib/exams/marksReminder";
import { GET as casGet } from "@/app/api/cas/results/exam-publishing/route";
import { POST as casRemind } from "@/app/api/cas/results/remind/route";
import { GET as internalGet } from "@/app/api/cas/internal-exams/publish/route";
import { POST as internalRemind } from "@/app/api/cas/internal-exams/remind/route";

const school = { id: "s1", role: "SCHOOL_ADMIN", school: "s1" };
const read = async (route, query) => {
  const response = await route(new Request(`http://localhost/api?${query}`), {});
  return { status: response.status, body: await response.json() };
};
const send = async (route, body) => {
  const response = await route(new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) }), {});
  return { status: response.status, body: await response.json() };
};

beforeEach(() => getActor.mockResolvedValue(school));

describe.each([
  ["CAS", casGet, casRemind, loadExamPublishing],
  ["INTERNAL", internalGet, internalRemind, loadPublishing],
])("%s publishing", (kind, get, remind, load) => {
  it("shows every grade of an exam, with today's reminders", async () => {
    load.mockResolvedValue({ exam: { id: "e1" }, exams: [], grades: [] });
    const { status, body } = await read(get, "exam=e1");
    expect(status).toBe(200);
    expect(body.data).toEqual({ exam: { id: "e1" }, exams: [], grades: [], remindersOf: kind });
    expect(load).toHaveBeenCalledWith(school, { exam: "e1" });
  });

  it("gives one grade's check as it is", async () => {
    load.mockResolvedValue({ grade: "Grade 2", missing: [] });
    const { body } = await read(get, "academicYear=y1&exam=e1&grade=Grade+2");
    expect(body.data).toEqual({ grade: "Grade 2", missing: [] });
    expect(load).toHaveBeenCalledWith(school, { academicYear: "y1", exam: "e1", grade: "Grade 2" });
  });

  it("reminds the teachers from a fresh check of that grade", async () => {
    load.mockResolvedValue({ grade: "Grade 2", subjects: [] });
    const { status, body } = await send(remind, { academicYear: "y1", exam: "e1", grade: "Grade 2" });
    expect(status).toBe(200);
    expect(body.data.reminded).toEqual([`${kind} Grade 2`]);
    expect(load).toHaveBeenCalledWith(school, { academicYear: "y1", exam: "e1", grade: "Grade 2" });
  });

  it("is for the school only", async () => {
    getActor.mockResolvedValue({ id: "t1", role: "TEACHER", school: "s1" });
    expect((await read(get, "exam=e1")).status).toBe(403);
    expect((await send(remind, { exam: "e1", grade: "Grade 2" })).status).toBe(403);
    expect(remindTeachers).not.toHaveBeenCalled();
  });
});

it("keeps Manage Exams' own list of a grade's exams", async () => {
  loadExamPublishing.mockResolvedValue({ students: 40, exams: [] });
  const { body } = await read(casGet, "academicYear=y1&grade=Grade+2");
  expect(body.data).toEqual({ students: 40, exams: [] });
});
