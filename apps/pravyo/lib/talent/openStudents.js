import StudentTalentProfile from "@pravyo/db/models/StudentTalentProfile";
import Student from "@/models/Student";
import { normalizeGradeValue } from "@/lib/academics/schoolGrades";

/**
 * Students without a school whom organisers can find by talent (owner,
 * 2026-12-23): only with a public profile, the one privacy choice. The page is open to everyone, so their name is shown here and
 * the organiser calls the parent; no invitation is needed.
 */
export async function findOpenStudents({ category = "", item = "", grade = "", limit = 200 } = {}) {
  const rows = await Student.find({ status: "INDEPENDENT", "publicProfile.visibility": "PUBLIC", isDeleted: { $ne: true } })
    .select("_id name grade")
    .lean();
  const students = new Map(rows.filter((row) => !grade || normalizeGradeValue(row.grade) === grade).map((row) => [String(row._id), row]));
  if (!students.size) return [];
  const talent = category ? { categories: { $elemMatch: { category, ...(item ? { item } : {}) } } } : { "categories.0": { $exists: true } };
  const profiles = await StudentTalentProfile.find({ student: { $in: [...students.values()].map((row) => row._id) }, ...talent })
    .select("student categories")
    .sort({ updatedAt: -1 })
    .limit(limit)
    .lean();
  return profiles.map((profile) => {
    const student = students.get(String(profile.student));
    return {
      id: String(student._id),
      name: student.name || "Student",
      grade: student.grade || "",
      talents: profile.categories.map((area) => area.item),
    };
  });
}
