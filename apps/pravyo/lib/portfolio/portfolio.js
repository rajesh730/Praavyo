import { APIError } from "@/lib/infrastructure/apiResponse";
import Student from "@/models/Student";
import Teacher from "@/models/Teacher";
import MediaAsset from "@/models/MediaAsset";
import mongoose from "mongoose";
import PortfolioEntry, { PORTFOLIO_KINDS } from "@pravyo/db/models/PortfolioEntry";
import { buildOwnRecordsLookupForSession } from "@/lib/students/studentIdentity";

/**
 * Shared rules for the lifelong portfolio (PortfolioEntry): who owns an entry,
 * what a valid entry looks like and how it is sent to the browser. Both the
 * owner's routes (/api/portfolio) and the verification routes use these.
 */

export const MAX_PORTFOLIO_ENTRIES = 200;

// Fields whose change voids a verification: the verifier vouched for them.
export const PORTFOLIO_CONTENT_FIELDS = ["kind", "customKind", "title", "organisation", "description", "skills", "startDate", "endDate", "link", "videoUrl", "media"];

const clean = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

function parseDay(value, label) {
  if (value === null || value === undefined || value === "") return { date: null };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { error: `Enter a valid ${label}` };
  return { date };
}

/**
 * Validate an entry from the browser. Returns `{ value }` with the cleaned
 * fields, or `{ error }` with a message for the owner.
 */
export function cleanPortfolioInput(body) {
  if (!body || typeof body !== "object") return { error: "Send the entry details" };

  const title = clean(body.title, 120);
  if (!title) return { error: "Give the entry a title" };

  const kind = PORTFOLIO_KINDS.includes(String(body.kind || "").toUpperCase())
    ? String(body.kind).toUpperCase()
    : "OTHER";

  const start = parseDay(body.startDate, "start date");
  if (start.error) return { error: start.error };
  const end = parseDay(body.endDate, "end date");
  if (end.error) return { error: end.error };
  if (start.date && end.date && end.date < start.date) {
    return { error: "The end date cannot be before the start date" };
  }

  const link = clean(body.link, 300);
  if (link) {
    let url;
    try {
      url = new URL(link);
    } catch {
      return { error: "Enter a full web link, starting with https://" };
    }
    if (!["http:", "https:"].includes(url.protocol)) {
      return { error: "Enter a full web link, starting with https://" };
    }
  }

  const videoUrl = clean(body.videoUrl, 300);
  if (videoUrl) {
    let url;
    try {
      url = new URL(videoUrl);
    } catch {
      return { error: "Enter a full video link, starting with https://" };
    }
    if (!["http:", "https:"].includes(url.protocol)) {
      return { error: "Enter a full video link, starting with https://" };
    }
  }

  const rawSkills = Array.isArray(body.skills) ? body.skills : String(body.skills || "").split(",");
  const skills = [...new Set(rawSkills.map((skill) => clean(skill, 40)).filter(Boolean))].slice(0, 12);
  const mediaIds = Array.isArray(body.mediaIds)
    ? [...new Set(body.mediaIds.map((id) => String(id || "").trim()).filter(Boolean))].slice(0, 6)
    : [];

  return {
    value: {
      kind,
      customKind: kind === "OTHER" ? clean(body.customKind, 40) : "",
      title,
      organisation: clean(body.organisation, 120),
      // Keep the owner's line breaks in the description.
      description: String(body.description ?? "").trim().slice(0, 1000),
      skills,
      startDate: start.date,
      endDate: end.date,
      link,
      videoUrl,
      mediaIds,
    },
  };
}

/** True when `next` changes anything a verifier vouched for. */
export function portfolioContentChanged(entry, next) {
  return PORTFOLIO_CONTENT_FIELDS.some((field) => {
    const before = entry[field] ?? null;
    const after = next[field] ?? null;
    if (Array.isArray(before) || Array.isArray(after)) {
      return JSON.stringify(before || []) !== JSON.stringify(after || []);
    }
    if (before instanceof Date || after instanceof Date) {
      return (before ? new Date(before).getTime() : null) !== (after ? new Date(after).getTime() : null);
    }
    return String(before ?? "") !== String(after ?? "");
  });
}

/** SELF_ADDED or VERIFIED: the label every screen shows. */
export function portfolioTrust(entry) {
  return entry?.verification?.status === "VERIFIED" ? "VERIFIED" : "SELF_ADDED";
}

/** An entry as the owner sees it. Never includes the link's secret. */
export function serializePortfolioEntry(entry) {
  const verification = entry.verification || {};
  return {
    id: String(entry._id),
    kind: entry.kind || "OTHER",
    customKind: entry.customKind || "",
    // Set by attachCertificates for an entry made from a certificate.
    certificate: entry.certificateInfo ? { id: entry.certificateInfo.id, url: entry.certificateInfo.url } : null,
    title: entry.title,
    organisation: entry.organisation || "",
    description: entry.description || "",
    skills: Array.isArray(entry.skills) ? entry.skills : [],
    startDate: entry.startDate || null,
    endDate: entry.endDate || null,
    link: entry.link || "",
    videoUrl: entry.videoUrl || "",
    media: Array.isArray(entry.media)
      ? entry.media.map((asset) => {
        const id = asset?._id || asset;
        return { id: String(id), url: asset?.url || `/api/media/r2/${id}` };
      })
      : [],
    visibility: entry.visibility || "PRIVATE",
    trust: portfolioTrust(entry),
    verification: {
      status: verification.status || "NONE",
      method: verification.method || "",
      requestedAt: verification.requestedAt || null,
      decidedAt: verification.decidedAt || null,
      decidedByName: verification.decidedByName || "",
      issuerEmail: verification.issuerEmail || "",
      issuerName: verification.issuerName || "",
      teacherName: verification.teacher?.name || "",
      schoolName: verification.school?.schoolName || verification.school?.name || "",
      note: verification.note || "",
    },
    createdAt: entry.createdAt || null,
    updatedAt: entry.updatedAt || null,
  };
}

export async function resolvePortfolioMedia(owner, mediaIds = []) {
  if (!mediaIds.length) return [];
  const ids = [...new Set(mediaIds.map((id) => String(id || "").trim()).filter(Boolean))];
  if (ids.some((id) => !mongoose.Types.ObjectId.isValid(id))) throw new APIError("One or more portfolio images are invalid", 400, "VALIDATION_ERROR");
  const ownerFilter = owner.ownerType === "STUDENT"
    ? { ownerStudent: owner.filter.student }
    : { ownerTeacher: owner.filter.teacher };
  const rows = await MediaAsset.find({
    _id: { $in: ids },
    ...ownerFilter,
    purpose: "PORTFOLIO_IMAGE",
    status: "READY",
  }).select("_id").lean();
  if (rows.length !== ids.length) throw new APIError("One or more portfolio images are not yours", 403, "FORBIDDEN");
  return ids;
}

/**
 * The portfolio owner behind a session: `{ ownerType, filter, name, student }`.
 * `filter` scopes every query to the owner's own entries. Students include
 * those in lifelong mode (they left the school); teachers need no school.
 */
export async function resolvePortfolioOwner(session) {
  const role = session?.user?.role;
  if (role === "STUDENT") {
    const student = await Student.findOne(buildOwnRecordsLookupForSession(session))
      .select("_id name school enrollments publicProfile.visibility")
      .lean();
    if (!student) throw new APIError("Student profile not found", 404, "NOT_FOUND");
    return { ownerType: "STUDENT", filter: { student: student._id }, name: student.name, student };
  }
  if (role === "TEACHER") {
    const teacher = await Teacher.findById(session.user.id).select("_id name publicProfile.visibility").lean();
    if (!teacher) throw new APIError("Teacher account not found", 404, "NOT_FOUND");
    return { ownerType: "TEACHER", filter: { teacher: teacher._id }, name: teacher.name, teacher };
  }
  throw new APIError("Forbidden", 403, "FORBIDDEN");
}

/**
 * A portfolio is private or public as a whole (owner, 2026-12-23): every entry
 * carries the same visibility, and a new one takes that of the others.
 */
export async function portfolioVisibility(owner) {
  return (await PortfolioEntry.exists({ ...owner.filter, visibility: "PUBLIC", isDeleted: { $ne: true } })) ? "PUBLIC" : "PRIVATE";
}

/** Is the profile page the portfolio appears on open to others? */
export const isProfilePublic = (owner) => (owner.student || owner.teacher)?.publicProfile?.visibility === "PUBLIC";
