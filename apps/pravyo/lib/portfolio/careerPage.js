import User from "@/models/User";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import Recommendation from "@pravyo/db/models/Recommendation";
import "@/models/MediaAsset";
import { LIFELONG_STATUSES } from "@pravyo/db/studentStatus";
import { attachCertificates, listOwnCertificates } from "@/lib/portfolio/portfolioCertificates";
import { portfolioKindLabel } from "@/lib/portfolio/portfolioKinds";
import { dreamWords, MAX_BEST, plannedSteps } from "@/lib/students/career";
import { forReaders, hidePhones } from "@/lib/writing/hidePhones";

/**
 * Everything on a student's career page. The student and a visitor get it from
 * this one place, so the two can never show different things. What only the
 * owner may see is added with `owner: true` and nowhere else.
 */
export const CAREER_FIELDS = "name grade school status enrollments publicProfile photoUrl profileId";

const ROLES = ["LEADERSHIP", "VOLUNTEERING", "INTERNSHIP", "JOB", "EXPERIENCE"];
const AWARDS = ["AWARD", "COMPETITION", "COURSE"];
const PLACES = ["WINNER", "RUNNER_UP", "THIRD_PLACE"];
const time = (value) => (value ? new Date(value).getTime() : 0);
const placeOf = (row) => { const at = PLACES.indexOf(row.placement); return at < 0 ? PLACES.length : at; };

/** One part that cannot be read never takes the page with it. */
async function part(name, work, missing) {
  try {
    return await work();
  } catch (error) {
    console.error(`[careerPage] ${name}:`, error.message);
    missing.push(name);
    return [];
  }
}

function entryItem(entry, owner) {
  const { status = "NONE", method = "", decidedByName = "" } = entry.verification || {};
  const verified = status === "VERIFIED";
  return {
    key: `entry:${entry._id}`,
    kind: entry.kind || "OTHER",
    type: portfolioKindLabel(entry),
    title: hidePhones(entry.title),
    by: hidePhones(entry.organisation),
    text: hidePhones(entry.description),
    skills: (entry.skills || []).filter((skill) => hidePhones(skill) === String(skill)),
    start: entry.startDate || null,
    end: entry.endDate || null,
    link: entry.link || "",
    videoUrl: entry.videoUrl || "",
    images: (entry.media || []).map((asset) => `/api/media/r2/${asset?._id || asset}`),
    origin: verified ? "VERIFIED" : "SELF",
    verifiedBy: verified ? decidedByName : "",
    byTeacher: verified && method === "TEACHER",
    ...(owner && status === "REQUESTED" ? { waiting: true } : {}),
  };
}

/** Praavyo certificates, then what the student added. Prizes first, then the newest. */
function awardsOf(certificates, entries, owner) {
  const added = new Map(entries.filter((entry) => entry.certificateInfo).map((entry) => [entry.certificateInfo.id, entry]));
  const issued = certificates
    // A performance or organisation-training certificate opens only for the
    // student's own circle, so a visitor sees it only if the student added it.
    .filter((row) => owner || row.showsByItself || added.has(row.id))
    .map((row) => ({
      key: `award:${row.id}`,
      title: row.title,
      by: row.organisation,
      date: row.date,
      text: hidePhones(added.get(row.id)?.description),
      url: owner ? row.url : row.publicUrl,
      origin: row.issuer,
      placement: row.placement,
      images: [],
      // For their CV: a visitor of the public profile sees this one too.
      ...(owner ? { open: row.showsByItself || added.has(row.id) } : {}),
    }));
  const own = entries
    .filter((entry) => !entry.certificateInfo && AWARDS.includes(entry.kind))
    .map((entry) => { const item = entryItem(entry, owner); return { ...item, date: item.start }; });
  return [...issued, ...own].sort((a, b) => placeOf(a) - placeOf(b) || time(b.date) - time(a.date));
}

/** A skill is shown with what proves it: the projects and roles it was used in. */
export function skillsWithProof(items) {
  const skills = new Map();
  const at = (name) => {
    const key = name.toLocaleLowerCase();
    if (!skills.has(key)) skills.set(key, { name, proof: [], teachers: [], text: "", link: "" });
    return skills.get(key);
  };
  for (const item of items) {
    const names = item.kind === "SKILL" ? [item.title] : item.skills || [];
    for (const name of names) {
      const skill = at(name);
      if (item.kind === "SKILL") Object.assign(skill, { text: item.text, link: item.link });
      else skill.proof.push(item.title);
      if (item.byTeacher && !skill.teachers.includes(item.verifiedBy)) skill.teachers.push(item.verifiedBy);
    }
  }
  return [...skills.values()].sort((a, b) => b.proof.length + b.teachers.length - (a.proof.length + a.teachers.length));
}

/** One row for each stay at a school, newest first: "Grade 4 to Grade 7". */
export function schoolsInOrder(enrollments = [], nameOf = () => "") {
  const years = [...enrollments].sort((a, b) => (b.academicYearStart ?? 0) - (a.academicYearStart ?? 0) || time(b.startedAt) - time(a.startedAt));
  const rows = [];
  for (const year of years) {
    const id = String(year.school || "");
    const last = rows.at(-1);
    if (last?.id === id) {
      Object.assign(last, { firstGrade: year.grade || last.firstGrade, start: year.startedAt || last.start });
      continue;
    }
    rows.push({
      id,
      name: year.schoolNameSnapshot || nameOf(id) || "School",
      firstGrade: year.grade || "",
      lastGrade: year.grade || "",
      start: year.startedAt || null,
      end: year.endedAt || null,
      current: year.status === "CURRENT",
    });
  }
  return rows;
}

export async function loadCareerPage(student, { owner = false } = {}) {
  const profile = student.publicProfile || {};
  const lifelong = LIFELONG_STATUSES.includes(student.status);
  const missing = [];
  const schoolIds = [...new Set((student.enrollments || []).map((row) => String(row.school || "")).filter(Boolean))];

  const [certificates, rows, written, recommendations, schools] = await Promise.all([
    part("certificates", () => listOwnCertificates({ student: student._id }), missing),
    part("portfolio", async () => attachCertificates(
      await PortfolioEntry.find({ student: student._id, ownerType: "STUDENT", isDeleted: { $ne: true } })
        .populate("media", "_id")
        .sort({ startDate: -1, createdAt: -1 })
        .limit(200)
        .lean()
    ), missing),
    part("writing", () => SchoolMagazineArticle.find({
      authorStudent: student._id,
      status: "APPROVED",
      // For everyone, or by a student without a school: theirs can be read
      // only while the profile is public.
      $or: [{ isPublished: true }, { school: null }],
      isDeleted: { $ne: true },
    })
      .select("school title content coverImage tags publishedAt updatedAt authorSchoolNameSnapshot")
      .sort({ publishedAt: -1, updatedAt: -1 })
      .limit(60)
      .lean(), missing),
    part("recommendations", () => Recommendation.find({ student: student._id, status: "SHOWN" }).sort({ writtenAt: -1 }).limit(20).lean(), missing),
    part("schools", () => (schoolIds.length ? User.find({ _id: { $in: schoolIds } }).select("schoolName name").lean() : []), missing),
  ]);

  const schoolName = new Map(schools.map((row) => [String(row._id), row.schoolName || row.name || ""]));
  const items = rows.filter((entry) => !entry.certificateInfo).map((entry) => entryItem(entry, owner));
  const ofKind = (...kinds) => items.filter((item) => kinds.includes(item.kind));
  const awards = awardsOf(certificates, rows, owner);
  const writings = written.map((row) => {
    const piece = forReaders(row);
    return {
      key: `writing:${row._id}`,
      type: "Writing",
      title: piece.title,
      date: row.publishedAt || row.updatedAt || null,
      by: row.school ? row.authorSchoolNameSnapshot || "" : "",
      images: row.coverImage?.url ? [String(row.coverImage.url)] : [],
      url: owner ? `/student/journey/writing/${row._id}` : row.school ? `/writings/${row._id}` : "",
      // Without a school there is no page of its own to open: it is read here.
      content: !owner && !row.school ? piece.content : "",
    };
  });

  const canBeBest = [...ofKind("PROJECT", ...ROLES, "OTHER"), ...writings, ...awards];
  const byKey = new Map(canBeBest.map((item) => [item.key, item]));
  const chosen = (profile.best || []).map((key) => byKey.get(key)).filter(Boolean);
  // Until the student chooses, the newest work with a picture stands here.
  const best = (chosen.length ? chosen : canBeBest.filter((item) => item.images.length)).slice(0, MAX_BEST);

  const school = student.school?._id ? { id: String(student.school._id), name: student.school.schoolName || student.school.name || "" } : null;
  const words = dreamWords(student.grade, { lifelong });
  const open = plannedSteps(student.grade, { lifelong });

  return {
    id: String(student._id),
    profileId: student.profileId || "",
    name: student.name || "Student",
    grade: lifelong ? "" : student.grade || "",
    school: lifelong ? null : school,
    alone: student.status === "INDEPENDENT",
    photoUrl: student.photoUrl || "",
    headline: hidePhones(profile.headline),
    bio: hidePhones(profile.bio),
    dreamLabel: words.label,
    dreams: (profile.dreams || []).map(hidePhones),
    lookingFor: hidePhones(profile.lookingFor),
    plan: open.filter(([field]) => profile[field]).map(([field, label]) => ({ label, text: hidePhones(profile[field]) })),
    best,
    roles: ofKind(...ROLES),
    education: schoolsInOrder(student.enrollments, (id) => schoolName.get(id)),
    awards,
    projects: ofKind("PROJECT"),
    skills: skillsWithProof(items),
    recommendations: recommendations.map((row) => ({
      id: String(row._id),
      name: row.teacherName,
      about: [row.teacherRole || "Teacher", row.schoolName].filter(Boolean).join(", "),
      text: hidePhones(row.text),
      date: row.writtenAt,
    })),
    writings,
    activities: ofKind("OTHER"),
    ...(owner ? {
      missing,
      // Anything chosen, or a picture to choose: otherwise there is nothing to pick.
      canBeBest: canBeBest.map(({ key, title, type, by, images }) => ({ key, title, type: type || "Certificate", by, image: images[0] || "" })),
      chosenBest: chosen.map((item) => item.key),
    } : {}),
  };
}

/** Small steps that make the page stronger. Only the owner gets them. */
export function nextSteps(page, { waiting = 0, asked = false, lifelong = false } = {}) {
  const has = (list) => list.length > 0;
  return [
    waiting > 0 && { text: "A teacher wrote about you. Read it, and choose if it goes on your profile.", label: "Read it", href: "recommendations" },
    !has(page.dreams) && { text: dreamWords(page.grade, { lifelong }).ask, label: "Answer", href: "direction" },
    !page.bio && { text: "Write a few lines about yourself: what you like, and what you are doing now.", label: "Write About me", href: "manage" },
    !has(page.roles) && { text: "Class monitor, club member or library helper? That is experience too.", label: "Add a role", href: "portfolio?add=LEADERSHIP" },
    !has(page.projects) && { text: "Did you make something? A model, a garden or a drawing, with a picture.", label: "Add a project", href: "portfolio?add=PROJECT" },
    has(page.education) && !has(page.recommendations) && !asked && { text: "A teacher who knows your work can write a few lines about you.", label: "Ask a teacher", href: "recommendations" },
  ].filter(Boolean).slice(0, 2);
}
