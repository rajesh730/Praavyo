import { APIError } from "@/lib/infrastructure/apiResponse";

export const TEACHER_PROFILE_VISIBILITIES = ["PRIVATE", "PUBLIC"];

const cleanLine = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

export function publicProfilePath(prefix, id) {
  return `/${prefix}/${encodeURIComponent(String(id))}`;
}

export function teacherPublicProfilePath(id) {
  return publicProfilePath("teachers", id);
}

export function cleanPublicProfileInput(body, { bioMaxLength = 800 } = {}) {
  if (!body || typeof body !== "object") return { error: "Send your public profile details" };

  const visibility = String(body.visibility || "PRIVATE").toUpperCase();
  if (!TEACHER_PROFILE_VISIBILITIES.includes(visibility)) {
    return { error: "Choose whether your profile is private or public" };
  }

  return {
    value: {
      visibility,
      headline: cleanLine(body.headline, 160),
      bio: String(body.bio ?? "").trim().slice(0, bioMaxLength),
    },
  };
}

export function cleanTeacherPublicProfileInput(body) {
  return cleanPublicProfileInput(body);
}

export function serializeTeacherPublicProfile(teacher) {
  const profile = teacher?.publicProfile || {};
  const id = teacher?._id || teacher?.id;
  return {
    visibility: TEACHER_PROFILE_VISIBILITIES.includes(profile.visibility) ? profile.visibility : "PRIVATE",
    headline: profile.headline || "",
    bio: profile.bio || "",
    updatedAt: profile.updatedAt || null,
    ...(id ? { publicPath: teacherPublicProfilePath(id) } : {}),
  };
}

export function requirePublicTeacherProfile(teacher) {
  if (!teacher || teacher.isDeleted === true || serializeTeacherPublicProfile(teacher).visibility !== "PUBLIC") {
    throw new APIError("Teacher profile not found", 404, "NOT_FOUND");
  }
  return teacher;
}
