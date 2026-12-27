import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import Student from "@/models/Student";

/**
 * Public writing by students without a school that Praavyo's team has not read
 * yet (owner, 2026-12-27: Praavyo looks after these children, so no parent's
 * number is needed). It is already public; the team reads it afterwards and
 * can delete it. A piece the student changed has to be read again.
 */
export const isToRead = ({ submittedAt, checkedAt }) => !checkedAt || new Date(submittedAt) > new Date(checkedAt);

/** How many pieces to read, by student id. Only students Super Admin can open. */
export async function writingToReadByStudent() {
  const rows = await SchoolMagazineArticle.aggregate([
    { $match: { school: null, status: "APPROVED", isDeleted: { $ne: true }, $expr: { $gt: ["$submittedAt", "$checkedAt"] } } },
    { $group: { _id: "$authorStudent", pieces: { $sum: 1 } } },
  ]);
  if (!rows.length) return new Map();
  const listed = await Student.find({ _id: { $in: rows.map((row) => row._id) }, status: "INDEPENDENT", isDeleted: { $ne: true } }).select("_id").lean();
  const ids = new Set(listed.map((student) => String(student._id)));
  return new Map(rows.filter((row) => ids.has(String(row._id))).map((row) => [String(row._id), row.pieces]));
}

export const totalOf = (byStudent) => [...byStudent.values()].reduce((sum, pieces) => sum + pieces, 0);
