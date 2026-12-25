// A teacher's students and the portfolio entries they are asked to verify.
jest.mock("next-auth/react", () => ({ useSession: jest.fn(() => ({ data: { user: { role: "TEACHER", name: "Sita Sharma" } }, status: "authenticated" })) }));
jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: () => {}, push: () => {} }), useSearchParams: () => new URLSearchParams("tab=students") }));
jest.mock("@/components/layout/DashboardLayout", () => ({ __esModule: true, default: ({ children }) => children }));
jest.mock("@pravyo/ui/useIsPhone", () => ({ __esModule: true, default: () => false }));

import TeacherDashboard from "@/app/teacher/dashboard/page";
import { showsPrograms } from "@/components/programs/ProgramManager";
import StudentsTab from "@/components/teacher/workspace/StudentsTab";
import VerificationRequest from "@/components/teacher/VerificationRequest";
import { actions, draw, words } from "../helpers/drawnScreen";

const student = (at, patch) => ({ id: `s${at}`, name: `Student ${at}`, grade: "Grade 4", section: "", rollNumber: String(at), ...patch });
const times = (count, make) => Array.from({ length: count }, (_, at) => make(at + 1));
const classOf = (grade) => ({ grade, assignmentType: "CLASS_TEACHER" });
const teaches = (grade, title) => ({ grade, assignmentType: "SUBJECT_TEACHER", subject: { code: title, title } });
const screen = (students, assignments = [classOf("Grade 4")]) => draw(<StudentsTab workspace={{ students, assignments }} />);

describe("my students", () => {
  it("are named once: the tab above already says it", () => {
    expect(draw(<TeacherDashboard />)).toMatch(/<h1 class="sr-only">My students<\/h1>/);
  });

  it("are only the list when there are few: no boxes of numbers, no search", () => {
    const html = screen(times(3, student));
    expect(words(html)).toContain("3 students");
    expect(html).not.toMatch(/<select|type="search"/);
    expect(words(html)).not.toMatch(/Grades I Teach|No sections|Not a class teacher|Clear|—/);
  });

  it("are found by name in a long list, and by grade when there are several", () => {
    const html = screen(times(20, (at) => student(at, at > 12 ? { grade: "Grade 5" } : {})), [classOf("Grade 4"), teaches("Grade 5", "Maths")]);
    expect(html).toContain('placeholder="Search name or roll number"');
    expect(words(html)).toContain("All my grades Grade 4 Grade 5");
    expect(words(html)).not.toContain("All sections");
  });

  it("name a section only when the school uses them", () => {
    expect(words(screen(times(3, student)))).not.toMatch(/section/i);
    const html = screen(times(10, (at) => student(at, { section: at > 5 ? "B" : "A" })));
    expect(words(html)).toContain("All sections");
    expect(words(html)).toContain("Section A");
  });

  it("stand by grade, the teacher's own class first, and say once what the teacher is to them", () => {
    const text = words(screen(
      times(6, (at) => student(at, { grade: at > 3 ? "Grade 5" : "Grade 4" })),
      [teaches("Grade 4", "Maths"), teaches("Grade 4", "Science"), classOf("Grade 5")],
    ));
    expect(text.indexOf("Grade 5")).toBeLessThan(text.indexOf("Grade 4"));
    expect(text.match(/Class teacher/g)).toHaveLength(1);
    expect(text.match(/Maths, Science/g)).toHaveLength(1);
  });

  it("open in parts when a grade is long", () => {
    const html = screen(times(30, student));
    expect(html.match(/<li\b/g)).toHaveLength(20);
    expect(actions(html)).toContain("Show 10 more");
  });
});

describe("a portfolio entry to verify", () => {
  const request = { id: "r1", studentName: "Aarav Adhikari", studentGrade: "Grade 8", title: "District Quiz", kind: "AWARD", organisation: "Quiz Club", requestedAt: "2026-12-20T00:00:00Z" };
  const html = draw(<VerificationRequest request={request} calendar="AD" onVerify={() => {}} onDecline={() => {}} />);

  it("says what it is and who asks, with the two answers", () => {
    expect(words(html)).toMatch(/District Quiz.*Quiz Club/);
    expect(words(html)).toContain("Aarav Adhikari · Grade 8");
    expect(actions(html)).toEqual(["Verify", "Decline"]);
  });

  it("asks for a note only after Decline", () => {
    expect(html).not.toContain("<input");
  });
});

describe("the programs of a teacher", () => {
  const none = { isSchool: false, loading: false, error: "", programs: [] };

  it("are left out when there are none, also their title", () => {
    expect(showsPrograms(none)).toBe(false);
    expect(showsPrograms({ ...none, programs: [{}] })).toBe(true);
  });

  it("stay while they load, when they fail, and for the school", () => {
    expect(showsPrograms({ ...none, loading: true })).toBe(true);
    expect(showsPrograms({ ...none, error: "No connection" })).toBe(true);
    expect(showsPrograms({ ...none, isSchool: true })).toBe(true);
  });
});
