import { randomInt } from "node:crypto";
import ProfileId from "@/models/ProfileId";
import Student from "@/models/Student";
import { profileIdFor, profileIdKey } from "./profileIdRules";

/** The student's own ID to share, made the first time it is needed. "" if that fails: a profile opens without it. */
export async function profileIdOf(student) {
  if (student.profileId) return student.profileId;
  try {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      // After a few busy numbers, a longer one.
      const made = profileIdFor(student.name, attempt < 6 ? randomInt(1000, 10000) : randomInt(100000, 1000000));
      try {
        await ProfileId.create({ _id: profileIdKey(made), student: student._id });
      } catch (error) {
        if (error?.code === 11000) continue;
        throw error;
      }
      await Student.updateOne({ _id: student._id, profileId: { $in: [null, ""] } }, { $set: { profileId: made } }, { timestamps: false });
      return (await Student.findById(student._id).select("profileId").lean())?.profileId || made;
    }
  } catch (error) {
    console.error("[profile id] not made:", error.message);
  }
  return "";
}

/** Whose ID was typed, or null. An account that joined a school's record leads there. */
export async function studentOfProfileId(typed) {
  const key = profileIdKey(typed);
  const row = key && await ProfileId.findById(key).lean();
  if (!row) return null;
  const student = await Student.findById(row.student).select("status mergedInto").lean();
  return student?.status === "MERGED" ? student.mergedInto || null : student?._id || null;
}
