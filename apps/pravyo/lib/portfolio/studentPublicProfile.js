import { publicProfilePath, cleanPublicProfileInput } from "@/lib/portfolio/teacherPublicProfile";

export function studentPublicProfilePath(id) {
  return publicProfilePath("students", id);
}

export function cleanStudentPublicProfileInput(body) {
  return cleanPublicProfileInput(body);
}

export function serializeStudentPublicProfile(student) {
  const profile = student?.publicProfile || {};
  const id = student?._id || student?.id;
  return {
    visibility: profile.visibility === "PUBLIC" ? "PUBLIC" : "PRIVATE",
    headline: profile.headline || "",
    bio: profile.bio || "",
    updatedAt: profile.updatedAt || null,
    ...(id ? { publicPath: studentPublicProfilePath(id) } : {}),
  };
}
