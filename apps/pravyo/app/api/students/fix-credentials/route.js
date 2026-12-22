import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth/authz";
import connectDB from "@/lib/infrastructure/db";
import Student from "@/models/Student";
import { generateUniqueStudentUsername } from "@/lib/students/studentIdentity";
import { DEFAULT_STUDENT_PASSWORD } from "@/lib/auth/passwordGenerator";
import bcrypt from "bcryptjs";

export const dynamic = "force-dynamic";

// This resets every student login in the school, so it must never run from a
// plain visit: a link, a preview or a prefetch is a GET. It stays POST only.
export async function POST() {
  try {
    const { session, error: authError } = await requireApiSession();
    if (authError) return authError;
    if (!session || session.user.role !== "SCHOOL_ADMIN") {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    await connectDB();

    // Fetch all students for this school
    const students = await Student.find({
      school: session.user.id,
      isDeleted: { $ne: true },
    });
    
    let updatedCount = 0;
    let errors = [];
    const credentials = [];

    for (const student of students) {
      try {
        // 1. Parse Name
        const nameParts = student.name.trim().split(/\s+/);
        let firstName = nameParts[0];
        let middleName = "";
        let lastName = "";

        if (nameParts.length === 1) {
            lastName = ""; 
        } else if (nameParts.length === 2) {
            lastName = nameParts[1];
        } else {
            lastName = nameParts[nameParts.length - 1];
            middleName = nameParts.slice(1, -1).join(" ");
        }

        // 2. Generate Credentials
        const username = await generateUniqueStudentUsername(Student, {
          firstName,
          grade: student.grade,
          rollNumber: student.rollNumber,
          school: session.user.id,
          excludeId: student._id,
        });

        const password = DEFAULT_STUDENT_PASSWORD;
        const hashedPassword = await bcrypt.hash(password, 10);

        // 3. Update Student
        student.firstName = firstName;
        student.middleName = middleName;
        student.lastName = lastName;
        student.username = username;
        student.password = hashedPassword;

        await student.save();
        updatedCount++;
        // The repaired login uses the default password again.
        credentials.push({ name: student.name, username, password });
      } catch (err) {
        console.error(`Failed to update student ${student._id}:`, err);
        errors.push({ id: student._id, name: student.name, error: err.message });
      }
    }

    return NextResponse.json({
      message: "Migration completed",
      total: students.length,
      updated: updatedCount,
      credentials,
      errors
    });

  } catch (error) {
    console.error("Migration Error:", error);
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
