import { followStates } from "@/lib/chat/follows";
import { openProfileHref } from "@/lib/public/publicStudent";
import Student from "@/models/Student";

const NEW_FOR = 14 * 86400000;

/** The writers beside their writing: id -> { id, href, state, canWrite }. `href` only while the profile is open, `state` only where one can follow. */
export async function writersFor(session, ids) {
  const rows = await Student.find({ _id: { $in: [...new Set(ids.filter(Boolean))] } }).select("status isDeleted grade publicProfile.visibility").lean();
  const states = await followStates(session, rows);
  return new Map(rows.map((row) => {
    const { state = "", canWrite = false } = states.get(String(row._id)) || {};
    const href = openProfileHref(row);
    const shown = !["BLOCKED", "CLOSED"].includes(state);
    return [String(row._id), { id: String(row._id), href: shown ? href : "", state: shown && (href || state !== "NONE") ? state : "", canWrite }];
  }));
}

/** New writing by the people one follows stands on top; the rest keeps its order. */
export function followedFirst(cards, now = Date.now()) {
  const first = ({ writer, publishedAt }) => ["FOLLOWING", "CONNECTED"].includes(writer?.state) && now - new Date(publishedAt).getTime() < NEW_FOR;
  return [...cards.filter(first), ...cards.filter((card) => !first(card))];
}
