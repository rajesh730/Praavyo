jest.mock("@/models/Student", () => ({
  __esModule: true,
  default: { find: jest.fn() },
}));

import Student from "@/models/Student";
import { findStudentDuplicateMatches } from "@/lib/students/studentDuplicateCheck";

const SCHOOL = "school-a";
const candidate = {
  _id: "student-1",
  name: "Aayush Sharma",
  grade: "Grade 3",
  section: "A",
  rollNumber: "12",
  registrationNumber: "REG-001",
  iemisNumber: "IEMIS-001",
  dateOfBirth: "2016-04-10T00:00:00.000Z",
  parentName: "Sita Sharma",
  parentContactNumber: "9800000000",
  parentEmail: "sita@example.com",
  status: "ACTIVE",
};

function mockFind(rows) {
  Student.find.mockReturnValue({
    select: () => ({ limit: () => ({ lean: () => Promise.resolve(rows) }) }),
  });
}

describe("student duplicate detection", () => {
  beforeEach(() => jest.clearAllMocks());

  it("marks the same IEMIS as a hard duplicate", async () => {
    mockFind([candidate]);

    const matches = await findStudentDuplicateMatches({
      schoolId: SCHOOL,
      input: { name: "Aayush Sharma", iemisNumber: "IEMIS-001" },
    });

    expect(matches[0]).toEqual(expect.objectContaining({
      hard: true,
      matchingFields: expect.arrayContaining(["student IEMIS number"]),
    }));
  });

  it("flags matching student and guardian details as a possible duplicate", async () => {
    mockFind([candidate]);

    const matches = await findStudentDuplicateMatches({
      schoolId: SCHOOL,
      input: {
        name: "  Aayush   Sharma ",
        dateOfBirth: "2016-04-10",
        grade: "Grade 3",
        parentName: "Sita Sharma",
        parentContactNumber: "9800000000",
      },
    });

    expect(matches[0]).toEqual(expect.objectContaining({
      hard: false,
      matchingFields: expect.arrayContaining([
        "student name",
        "date of birth",
        "guardian name",
        "guardian phone",
      ]),
    }));
  });

  it("does not flag a same-name student with different guardian details", async () => {
    mockFind([candidate]);

    const matches = await findStudentDuplicateMatches({
      schoolId: SCHOOL,
      input: {
        name: "Aayush Sharma",
        dateOfBirth: "2016-04-10",
        grade: "Grade 3",
        parentName: "Mina BK",
        parentContactNumber: "9811111111",
      },
    });

    expect(matches).toHaveLength(0);
  });
});
