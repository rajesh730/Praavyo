import mongoose from "mongoose";
import Student from "@/models/Student";
import User from "@/models/User";
import { ON_PRAAVYO_ROLES, ON_PRAAVYO_STUDENT } from "@/lib/public/publicStudent";

const LIVE = { $in: ["APPROVED", "SUBSCRIBED"] };

/** Is this signed-in person one of "everyone on Praavyo"? An organiser only while Praavyo has approved them. */
export async function isOnPraavyo(session) {
  const { role, id } = session?.user || {};
  if (!ON_PRAAVYO_ROLES.includes(role) || session.error) return false;
  return role !== "ORGANIZER" || Boolean(await User.exists({ _id: id, role, status: LIVE }));
}

/** May they open this student's page, or what is on it? `more`: what else must be true of the student. */
export async function mayOpenProfile(session, studentIds, more = {}) {
  const ids = [studentIds].flat().filter((id) => mongoose.isValidObjectId(id));
  return Boolean(ids.length && await isOnPraavyo(session) && await Student.exists({ ...ON_PRAAVYO_STUDENT, ...more, _id: { $in: ids } }));
}
