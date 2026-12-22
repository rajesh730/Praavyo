jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/lib/auth/authOptions", () => ({ authOptions: {} }));
jest.mock("@/lib/infrastructure/db", () => jest.fn());
jest.mock("@/models/Teacher", () => ({ __esModule: true, default: { findById: jest.fn() } }));
jest.mock("@/models/User", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@pravyo/db/models/cas/CasSubject", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@pravyo/db/models/TeacherMembership", () => ({ __esModule: true, default: { find: jest.fn() } }));
jest.mock("@pravyo/db/models/TeacherTeachingAssignment", () => ({
  __esModule: true,
  default: { find: jest.fn() },
}));

import { getServerSession } from "next-auth";
import Teacher from "@/models/Teacher";
import User from "@/models/User";
import CasSubject from "@pravyo/db/models/cas/CasSubject";
import TeacherMembership from "@pravyo/db/models/TeacherMembership";
import TeacherTeachingAssignment from "@pravyo/db/models/TeacherTeachingAssignment";
import { GET } from "@/app/api/teacher/journey/route";

const OLD_SCHOOL = "507f1f77bcf86cd799439001";
const NEW_SCHOOL = "507f1f77bcf86cd799439002";
const SUBJECT = "507f1f77bcf86cd799439099";
const chain = (value) => ({ select: () => chain(value), sort: () => chain(value), lean: async () => value });
const call = async () => {
  const response = await GET(new Request("http://localhost/api/teacher/journey"));
  return { status: response.status, body: await response.json() };
};

describe("teacher journey", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Teacher.findById.mockReturnValue(chain({ name: "Gita Rai", username: "gita", email: "gita@example.com", phone: "" }));
    User.find.mockReturnValue(chain([
      { _id: OLD_SCHOOL, schoolName: "Old School" },
      { _id: NEW_SCHOOL, schoolName: "New School" },
    ]));
    CasSubject.find.mockReturnValue(chain([{ _id: SUBJECT, titleEn: "Science" }]));
  });

  it("opens for a teacher with no current school (lifelong mode) and keeps the schools they left", async () => {
    getServerSession.mockResolvedValue({ user: { id: "t1", role: "TEACHER", schoolId: null, lifelong: true } });
    TeacherMembership.find.mockReturnValue(chain([{
      _id: "m1",
      school: OLD_SCHOOL,
      status: "LEFT",
      designation: "Science Teacher",
      dateOfJoining: new Date("2020-04-01"),
      leftAt: new Date("2025-03-31"),
      endedAssignments: [{ grade: "Grade 3", assignmentType: "SUBJECT_TEACHER", subjectTitle: "Science" }],
    }]));

    const { status, body } = await call();
    expect(status).toBe(200);
    expect(body.data.teacher.name).toBe("Gita Rai");
    expect(body.data.schools).toEqual([expect.objectContaining({
      schoolName: "Old School",
      status: "LEFT",
      designation: "Science Teacher",
      roles: [{ grade: "Grade 3", type: "SUBJECT_TEACHER", subject: "Science" }],
    })]);
    // Nothing current, so live assignments are never read.
    expect(TeacherTeachingAssignment.find).not.toHaveBeenCalled();
  });

  it("lists the current school first, with its live assignments, then the schools left", async () => {
    getServerSession.mockResolvedValue({ user: { id: "t1", role: "TEACHER", schoolId: NEW_SCHOOL } });
    TeacherMembership.find.mockReturnValue(chain([
      { _id: "m1", school: OLD_SCHOOL, status: "LEFT", dateOfJoining: new Date("2018-04-01"), leftAt: new Date("2022-03-31"), endedAssignments: [] },
      { _id: "m2", school: NEW_SCHOOL, status: "ACTIVE", dateOfJoining: new Date("2022-04-15"), endedAssignments: [] },
    ]));
    TeacherTeachingAssignment.find.mockReturnValue(chain([
      { school: NEW_SCHOOL, grade: "Grade 4", assignmentType: "CLASS_TEACHER", subject: null },
      { school: NEW_SCHOOL, grade: "Grade 5", assignmentType: "SUBJECT_TEACHER", subject: SUBJECT },
    ]));

    const { body } = await call();
    expect(body.data.schools.map((row) => row.schoolName)).toEqual(["New School", "Old School"]);
    expect(body.data.schools[0].leftAt).toBeNull();
    expect(body.data.schools[0].roles).toEqual([
      { grade: "Grade 4", type: "CLASS_TEACHER", subject: "" },
      { grade: "Grade 5", type: "SUBJECT_TEACHER", subject: "Science" },
    ]);
    // Only the teacher's own rows are read.
    expect(TeacherMembership.find).toHaveBeenCalledWith({ teacher: "t1" });
    expect(TeacherTeachingAssignment.find).toHaveBeenCalledWith({ teacher: "t1", school: { $in: [NEW_SCHOOL] } });
  });

  it("is for teachers only", async () => {
    getServerSession.mockResolvedValue({ user: { id: "s1", role: "STUDENT" } });
    expect((await call()).status).toBe(403);
  });
});
