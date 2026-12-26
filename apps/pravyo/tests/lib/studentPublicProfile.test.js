import { STUDENT_BIO_MAX_LENGTH } from "@pravyo/core/studentProfile";
import Student from "@/models/Student";
import { cleanStudentPublicProfileInput } from "@/lib/portfolio/studentPublicProfile";
import { cleanTeacherPublicProfileInput } from "@/lib/portfolio/teacherPublicProfile";

describe("student About me length", () => {
  const long = "a".repeat(STUDENT_BIO_MAX_LENGTH);

  it("keeps a long About me whole, and the database accepts it", () => {
    const { value } = cleanStudentPublicProfileInput({ bio: long });
    expect(value.bio).toBe(long);
    const student = new Student({ publicProfile: value });
    expect(student.validateSync(["publicProfile.bio"])).toBeFalsy();
  });

  it("stops at the student limit and leaves teachers at 800", () => {
    expect(cleanStudentPublicProfileInput({ bio: `${long}b` }).value.bio).toBe(long);
    expect(cleanTeacherPublicProfileInput({ bio: long }).value.bio).toHaveLength(800);
  });
});
