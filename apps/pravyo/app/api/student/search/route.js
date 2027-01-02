import { defineRoute } from "@/lib/infrastructure/routeHandler";
import { APIError, successResponse } from "@/lib/infrastructure/apiResponse";
import { blockedFor, followStates } from "@/lib/chat/follows";
import { applyRateLimit } from "@/lib/auth/rateLimit";
import { HIDDEN_FROM_PUBLIC_STATUSES } from "@pravyo/db/studentStatus";
import { ON_PRAAVYO_STUDENT } from "@/lib/public/publicStudent";
import { publicWriting } from "@/lib/public/publicWritings";
import { escapeRegex } from "@/lib/shared/pagination";
import { studentOfProfileId } from "@/lib/students/profileId";
import { profileIdPart, studentWords } from "@/lib/students/profileIdRules";
import { buildEventStudentLookupForSession } from "@/lib/students/studentIdentity";
import { hidePhones } from "@/lib/writing/hidePhones";
import { readableByStudent } from "@/lib/writing/readable";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import Student from "@/models/Student";
import "@/models/User";

export const dynamic = "force-dynamic";
const MOST = 20;

/** ?q: a student's ID or a part of it, name, grade or the line under the name, for students whose profile is open on Praavyo, and writing this student may read. */
export const GET = defineRoute({ roles: ["STUDENT"], errorMessage: "Search did not work" }, async ({ request, session }) => {
  const q = String(new URL(request.url).searchParams.get("q") || "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (q.length < 2) return successResponse(200, "Loaded", { students: [], writings: [] });
  const limit = await applyRateLimit({ key: `student-search:${session.user.id}`, windowMs: 10 * 60 * 1000, max: 120 });
  if (!limit.ok) throw new APIError("You searched many times. Wait a few minutes.", 429, "RATE_LIMITED");
  const me = await Student.findOne(buildEventStudentLookupForSession(session)).select("school").lean();
  if (!me) throw new APIError("Student profile not found", 404, "NOT_FOUND");

  const words = new RegExp(escapeRegex(q), "i");
  const byId = await studentOfProfileId(q);
  const own = String(byId || "") === String(me._id);
  const part = profileIdPart(q);
  const blocked = await blockedFor(session);
  const fits = byId ? { _id: byId } : { $or: [{ $and: studentWords(q) }, ...(part ? [{ profileId: part }] : [])] };
  const who = own ? { _id: me._id } : { $and: [ON_PRAAVYO_STUDENT, fits], _id: { $nin: [me._id, ...blocked] } };
  const [students, writings] = await Promise.all([
    Student.find(who).select("name grade school photoUrl status profileId").populate("school", "schoolName").sort({ name: 1 }).limit(MOST).lean(),
    SchoolMagazineArticle.find({ isDeleted: { $ne: true }, $and: [{ $or: [{ title: words }, { tags: words }] }, { $or: [await readableByStudent(me), await publicWriting()] }] })
      .select("title authorStudent publishedAt submittedAt").populate("authorStudent", "name").sort({ publishedAt: -1, submittedAt: -1 }).limit(MOST).lean(),
  ]);
  // A right ID of a closed profile: say so, and never whose it is.
  const closed = Boolean(byId && !students.length && !blocked.includes(String(byId)) && await Student.exists({ _id: byId, isDeleted: { $ne: true }, status: { $nin: HIDDEN_FROM_PUBLIC_STATUSES } }));
  const follow = await followStates(session, students);
  const button = (row) => follow.get(String(row._id)) || { state: "", canWrite: false };
  // Whoever one can follow stands first.
  const near = [...students.filter((row) => follow.has(String(row._id))), ...students.filter((row) => !follow.has(String(row._id)))];
  return successResponse(200, "Loaded", {
    closed,
    students: near.map((row) => ({ id: String(row._id), name: row.name || "Student", photoUrl: row.photoUrl || "", grade: row.grade || "", school: row.school?.schoolName || "", follow: button(row).state, canWrite: button(row).canWrite, ...(part?.test(row.profileId || "") && { profileId: row.profileId }), ...(own && { me: true }) })),
    writings: writings.map((row) => ({ id: String(row._id), title: hidePhones(row.title), writer: row.authorStudent?.name || "Student" })),
  });
});
