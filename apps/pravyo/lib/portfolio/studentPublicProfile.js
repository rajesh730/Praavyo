import { STUDENT_BIO_MAX_LENGTH } from "@pravyo/core/studentProfile";
import { publicProfilePath } from "@/lib/portfolio/teacherPublicProfile";

/**
 * Who can see a student's profile. One choice for the whole page:
 *   PRIVATE  only the student (their school keeps its own records)
 *   PRAAVYO  everyone signed in: students, teachers, schools and approved organisations
 *   PUBLIC   the whole internet, which needs a parent's yes (lib/students/profileVisibility.js)
 */
export const STUDENT_VISIBILITIES = ["PRIVATE", "PRAAVYO", "PUBLIC"];

/** How every new student starts (owner, 2027-01-02): open on Praavyo, never on the internet. */
export const openAtStart = () => ({ visibility: "PRAAVYO", openByDefault: true });

export function studentPublicProfilePath(id) {
  return publicProfilePath("students", id);
}

/** The same page, for people who are signed in. */
export function signedInProfilePath(id) {
  return publicProfilePath("people", id);
}

/** What was sent, and nothing that was not: "About me" stays as it is when only the choice is sent. */
export function cleanStudentPublicProfileInput(body) {
  if (!body || typeof body !== "object") return { error: "Send your profile details" };
  const value = {};
  if (body.visibility !== undefined) {
    value.visibility = String(body.visibility).toUpperCase();
    if (!STUDENT_VISIBILITIES.includes(value.visibility)) return { error: "Choose who can see your profile" };
  }
  if (body.headline !== undefined) value.headline = String(body.headline ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
  if (body.bio !== undefined) value.bio = String(body.bio ?? "").trim().slice(0, STUDENT_BIO_MAX_LENGTH);
  return Object.keys(value).length ? { value } : { error: "Send your profile details" };
}

export function serializeStudentPublicProfile(student) {
  const profile = student?.publicProfile || {};
  const id = student?._id || student?.id;
  const visibility = STUDENT_VISIBILITIES.includes(profile.visibility) ? profile.visibility : "PRIVATE";
  return {
    visibility,
    // Told or asked once. A page that is open already was the student's own choice, unless Praavyo opened it.
    chosen: !profile.openByDefault && (visibility !== "PRIVATE" || Boolean(profile.chosenAt)),
    // The parent's answer about the whole internet: "", ASKED, YES or NO.
    internet: profile.internet?.status || "",
    headline: profile.headline || "",
    bio: profile.bio || "",
    updatedAt: profile.updatedAt || null,
    ...(id ? { publicPath: visibility === "PRAAVYO" ? signedInProfilePath(id) : studentPublicProfilePath(id) } : {}),
  };
}
