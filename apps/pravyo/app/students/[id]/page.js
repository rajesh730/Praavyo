/* eslint-disable @next/next/no-img-element -- portfolio media URLs are runtime-controlled media endpoints. */
import Link from "next/link";
import mongoose from "mongoose";
import { notFound } from "next/navigation";
import connectDB from "@/lib/infrastructure/db";
import Student from "@/models/Student";
import User from "@/models/User";
import Achievement from "@/models/Achievement";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import { HIDDEN_FROM_PUBLIC_STATUSES } from "@pravyo/db/studentStatus";
import { INDEPENDENT_STUDENT_LABEL } from "@pravyo/core/independentStudents";
import "@/models/MediaAsset";
import "@/models/Event";
import { getActiveCertificateFilter } from "@/lib/events/certificates";
import WritingContent, { WritingPreview } from "@/components/writing/WritingContent";
import {
  serializeWritingImage,
  WritingCover,
  WritingTags,
} from "@/components/writing/WritingMedia";
import AppDate from "@/components/common/AppDate";
import AppPeriod from "@/components/common/AppPeriod";
import EnrollmentRange from "@/components/common/EnrollmentRange";
import {
  formatAuthoredEra,
  getAuthoredSchoolName,
} from "@/lib/writing/writingProvenance";
import PublicSiteNav from "@/components/public/PublicSiteNav";
import PersonPhoto from "@/components/profile/PersonPhoto";
import ExpandableStoryText from "@/components/public/ExpandableStoryText";
import PublicShareButton from "@/components/public/PublicShareButton";
import ContactParentButton from "@/components/public/ContactParentButton";
import { ArrowRight as FaArrowRight, BadgeCheck as FaCertificate, CircleCheck as FaCheckCircle, GraduationCap as FaGraduationCap, Medal as FaMedal, Trophy as FaTrophy } from "lucide-react";
import { academicYearDisplayLabel } from "@pravyo/core/nepaliDate";
import { serializeStudentPublicProfile } from "@/lib/portfolio/studentPublicProfile";
import { khojFeed } from "@/lib/khoj/words";
import { studentPoints } from "@/lib/points/studentPoints";
import PointsList from "@/components/student/PointsList";
import { forReaders, hidePhones } from "@/lib/writing/hidePhones";
import { portfolioKindLabel } from "@/lib/portfolio/portfolioKinds";
import { attachCertificates } from "@/lib/portfolio/portfolioCertificates";

// Never cached: a profile made private must close at once.
export const dynamic = "force-dynamic";

function displayAcademicYear(entry) {
  return academicYearDisplayLabel(entry?.academicYear, {
    yearStart: entry?.academicYearStart,
  });
}

function formatPlacement(value) {
  if (value === "RUNNER_UP") return "1st Runner Up";
  if (value === "THIRD_PLACE") return "2nd Runner Up";
  return String(value || "Participant").replaceAll("_", " ");
}

// Group a student's writings by the school they were authored at, ordered to
// match the school-journey timeline (current/most-recent era first). Each piece
// stays owned by its origin school; this just organizes the portfolio so a
// transferred student's work reads as distinct chapters per school.
function groupWritingsBySchool(writings = [], journey = []) {
  const order = new Map(
    journey.map((entry, index) => [String(entry.schoolId), index])
  );
  const groups = new Map();

  for (const writing of writings) {
    const schoolId = writing.school?._id ? String(writing.school._id) : "";
    const key = schoolId || getAuthoredSchoolName(writing, "");
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        schoolId,
        schoolName: writing.school ? getAuthoredSchoolName(writing, writing.school.schoolName) : "Own writing",
        writings: [],
      });
    }
    groups.get(key).writings.push(writing);
  }

  // Schools present in the journey sort by their timeline position; any others
  // (e.g. origin school missing from enrollment history) fall to the end.
  return [...groups.values()].sort((a, b) => {
    const ai = order.has(a.schoolId) ? order.get(a.schoolId) : Number.MAX_SAFE_INTEGER;
    const bi = order.has(b.schoolId) ? order.get(b.schoolId) : Number.MAX_SAFE_INTEGER;
    return ai - bi;
  });
}

async function getPortfolioData(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;

  await connectDB();

  const student = await Student.findOne({
    _id: id,
    isDeleted: { $ne: true },
    status: { $nin: HIDDEN_FROM_PUBLIC_STATUSES },
  })
    .select("name firstName lastName grade school status createdAt enrollments publicProfile photoUrl")
    .populate("school", "schoolName schoolLocation")
    .lean();

  if (!student) return null;

  const schoolObjectId = student.school?._id || student.school;

  const [achievementsRaw, writingsRaw, portfolioRaw] = await Promise.all([
    Achievement.find({
      student: id,
      isPublic: true,
      ...getActiveCertificateFilter(),
    })
      .sort({ awardedAt: -1 })
      .select(
        "title placement level awardedAt certificateUrl certificateCode certificateRecipientName teamName recipientType event"
      )
      .populate(
        "event",
        "title date eventScope publicResultsEnabled resultsPublished"
      )
      .limit(40)
      .lean(),
    SchoolMagazineArticle.find({
      authorStudent: id,
      status: "APPROVED",
      // Published by a school, or made public by a student without one. The
      // latter can be read only while this profile is public.
      $or: [{ isPublished: true }, { school: null }],
      isDeleted: { $ne: true },
    })
      .select(
        "school title content coverImage tags publishedAt updatedAt authorSchoolNameSnapshot authorGrade authorAcademicYear"
      )
      .populate("school", "schoolName")
      .sort({ publishedAt: -1, updatedAt: -1 })
      .limit(24)
      .lean(),
    PortfolioEntry.find({ student: id, ownerType: "STUDENT", isDeleted: { $ne: true } })
      .select("student teacher certificate kind customKind title organisation description skills startDate endDate link videoUrl media verification createdAt")
      .populate("media", "_id")
      .sort({ startDate: -1, createdAt: -1 })
      .limit(60)
      .lean(),
  ]);

  // Only surface achievements tied to genuinely public, published events.
  const achievements = achievementsRaw.filter(
    (achievement) =>
      achievement.event?.eventScope === "PLATFORM" &&
      achievement.event?.publicResultsEnabled &&
      achievement.event?.resultsPublished
  );

  const publicProfile = serializeStudentPublicProfile(student);
  // A public achievement or writing never publishes a student's identity by
  // itself. The student must explicitly publish this profile.
  if (publicProfile.visibility !== "PUBLIC") {
    return null;
  }

  // The student's own words, without phone numbers.
  publicProfile.headline = hidePhones(publicProfile.headline);
  publicProfile.bio = hidePhones(publicProfile.bio);

  // A certificate already among the achievements is not shown twice; what the
  // student wrote about it is shown there.
  const listed = new Map(achievements.map((row) => [String(row._id), row]));
  const portfolio = (await attachCertificates(portfolioRaw)).filter((entry) => {
    const shown = entry.certificateInfo && listed.get(entry.certificateInfo.id);
    if (shown) shown.note = hidePhones(entry.description);
    return !shown;
  }).map((entry) => ({
    id: String(entry._id),
    kind: entry.kind || "OTHER",
    customKind: entry.customKind || "",
    certificateUrl: entry.certificateInfo?.publicUrl || "",
    title: hidePhones(entry.title),
    organisation: entry.organisation || "",
    description: hidePhones(entry.description),
    skills: Array.isArray(entry.skills) ? entry.skills : [],
    startDate: entry.startDate || null,
    endDate: entry.endDate || null,
    link: entry.link || "",
    videoUrl: entry.videoUrl || "",
    media: Array.isArray(entry.media) ? entry.media.map((asset) => ({ id: String(asset?._id || asset), url: `/api/media/r2/${asset?._id || asset}` })) : [],
    trust: entry.verification?.status === "VERIFIED" ? "VERIFIED" : "SELF_ADDED",
  }));

  const eventIds = new Set(
    achievements.map((a) => String(a.event?._id || a.event)).filter(Boolean)
  );

  // Build the multi-school journey from enrollment history (newest first).
  const enrollments = Array.isArray(student.enrollments)
    ? student.enrollments
    : [];
  const enrollmentSchoolIds = Array.from(
    new Set(enrollments.map((entry) => String(entry.school)).filter(Boolean))
  );
  const journeySchools = enrollmentSchoolIds.length
    ? await User.find({ _id: { $in: enrollmentSchoolIds } })
        .select("schoolName name")
        .lean()
    : [];
  const journeySchoolNameById = new Map(
    journeySchools.map((s) => [String(s._id), s.schoolName || s.name || "School"])
  );
  const journey = enrollments
    .map((entry) => ({
      schoolId: String(entry.school),
      schoolName:
        entry.schoolNameSnapshot ||
        journeySchoolNameById.get(String(entry.school)) ||
        "School",
      grade: entry.grade,
      academicYear: entry.academicYear,
      academicYearStart: entry.academicYearStart ?? null,
      status: entry.status,
      startedAt: entry.startedAt || null,
      endedAt: entry.endedAt || null,
    }))
    .sort(
      (a, b) =>
        (b.academicYearStart ?? 0) - (a.academicYearStart ?? 0)
    );
  const schoolsCount = enrollmentSchoolIds.length || (schoolObjectId ? 1 : 0);

  const [khoj, points] = await Promise.all([khojFeed({ studentId: student._id, mine: true }), studentPoints(student._id)]);

  return {
    student,
    publicProfile,
    portfolio,
    points,
    khoj: { ...khoj.me, latest: khoj.list.slice(0, 12).map(({ word, meaning }) => ({ word, meaning })) },
    achievements,
    writings: writingsRaw.map((writing) => ({
      ...forReaders(writing),
      coverImage: serializeWritingImage(writing.coverImage),
    })),
    journey,
    stats: {
      achievements: achievements.length,
      wins: achievements.filter((a) => a.placement === "WINNER").length,
      certificates: achievements.filter((a) => a.certificateUrl).length,
      writings: writingsRaw.length,
      portfolio: portfolio.length,
      competitions: eventIds.size,
      schools: schoolsCount,
    },
  };
}

export async function generateMetadata({ params }) {
  const resolvedParams = await params;
  const data = await getPortfolioData(resolvedParams.id);
  if (!data) return { title: "Student portfolio not found" };

  const name = data.student.name || "Student";
  const school = data.student.school?.schoolName || "";
  const at = school ? ` at ${school}` : "";
  const { achievements, writings, wins } = data.stats;
  const highlights = [
    achievements ? `${achievements} achievement${achievements === 1 ? "" : "s"}` : "",
    wins ? `${wins} win${wins === 1 ? "" : "s"}` : "",
    writings ? `${writings} published piece${writings === 1 ? "" : "s"}` : "",
  ].filter(Boolean);
  const title = `${name} — Verified Student Portfolio`;
  const description = highlights.length
    ? `${name}${at}: ${highlights.join(", ")}, on Praavyo.`
    : `Achievements, certificates and portfolio of ${name}${at}, on Praavyo.`;
  const url = `/students/${resolvedParams.id}`;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      type: "profile",
      siteName: "Praavyo",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

function AchievementRow({ achievement }) {
  const isWinner = achievement.placement === "WINNER";
  return (
    <article className="card flex h-full items-start gap-4 p-4 transition-colors hover:border-brand-line">
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-control ${
          isWinner ? "bg-warning-soft text-warning" : "bg-surface-2 text-muted"
        }`}
      >
        {isWinner ? <FaTrophy /> : <FaMedal />}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`badge badge-neutral ${
              isWinner ? "bg-warning-soft text-warning" : "bg-surface-2 text-muted"
            }`}
          >
            {formatPlacement(achievement.placement)}
          </span>
          {achievement.event?.title && (
            <span className="text-xs text-muted">
              {achievement.event.title}
            </span>
          )}
        </div>
        <h3 className="mt-2 text-sm font-semibold text-ink">
          {achievement.title}
        </h3>
        <p className="mt-1 text-xs text-muted">
          <AppDate value={achievement.awardedAt || achievement.event?.date} />
        </p>
        {achievement.note && <p className="mt-2 whitespace-pre-line text-sm leading-6 text-body">{achievement.note}</p>}
        {achievement.certificateUrl && (
          <a
            href={achievement.certificateUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-strong"
          >
            <FaCertificate /> View certificate
          </a>
        )}
      </div>
    </article>
  );
}

function WritingCard({ writing }) {
  if (!writing.school) {
    return (
      <article className="card h-full p-4">
        <h3 className="text-sm font-semibold text-ink [overflow-wrap:anywhere]">{writing.title}</h3>
        <WritingCover coverImage={writing.coverImage} title={writing.title} className="mt-3 aspect-[16/9]" />
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer font-semibold text-brand-strong">Read writing</summary>
          <WritingContent content={writing.content} className="mt-2 text-ink" />
        </details>
      </article>
    );
  }
  return (
    <Link
      href={`/writings/${writing._id}`}
      className="card transition-colors hover:border-brand-line hover:bg-surface-2 block h-full p-4 transition-colors hover:border-brand-line"
    >
      <div className="flex flex-wrap gap-2">
        <span className="badge badge-success uppercase">
          Published
        </span>
      </div>
      <h3 className="mt-2 line-clamp-2 text-sm font-semibold text-ink">
        {writing.title}
      </h3>
      <WritingCover coverImage={writing.coverImage} title={writing.title} className="mt-3 aspect-[16/9]" />
      {formatAuthoredEra(writing) && (
        <p className="mt-1.5 inline-flex items-center gap-1.5 text-2xs text-muted">
          <FaGraduationCap className="text-brand-strong" />
          {formatAuthoredEra(writing)}
        </p>
      )}
      <WritingPreview
        content={writing.content}
        maxLength={140}
        className="mt-2 line-clamp-3 text-xs leading-5 text-muted"
      />
      <WritingTags tags={writing.tags} className="mt-3" />
      <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-strong">
        Read writing <FaArrowRight />
      </p>
    </Link>
  );
}

function PortfolioCard({ entry }) {
  const dated = Boolean(entry.startDate || entry.endDate);
  return (
    <article className="card h-full p-4">
      <div className="flex flex-wrap gap-2">
        <span className="badge badge-brand text-xs">{portfolioKindLabel(entry)}</span>
        <span className={entry.trust === "VERIFIED" ? "badge badge-success text-xs" : "badge badge-neutral text-xs"}>{entry.trust === "VERIFIED" ? "Verified" : "Self-added"}</span>
      </div>
      <h3 className="mt-2 font-semibold text-ink">{entry.title}</h3>
      <p className="mt-1 text-sm text-muted">{entry.organisation}{entry.organisation && dated ? "\u00a0· " : ""}{dated && <AppPeriod start={entry.startDate} end={entry.endDate} />}</p>
      {entry.description && <p className="mt-3 whitespace-pre-line text-sm leading-6 text-body">{entry.description}</p>}
      {entry.skills.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{entry.skills.map((skill) => <span key={skill} className="badge badge-neutral text-xs">{skill}</span>)}</div>}
      {entry.media.length > 0 && <div className="mt-3 grid grid-cols-2 gap-2">{entry.media.map((media) => <img key={media.id} src={media.url} alt={`${entry.title} evidence`} className="h-28 w-full rounded-control object-cover" loading="lazy" />)}</div>}
      <div className="mt-3 flex flex-wrap gap-3">
        {entry.certificateUrl && <a href={entry.certificateUrl} target="_blank" rel="noreferrer" className="text-sm font-semibold text-brand-strong">View certificate</a>}
        {entry.link && <a href={entry.link} target="_blank" rel="noreferrer nofollow" className="text-sm font-semibold text-brand-strong">Evidence link</a>}
        {entry.videoUrl && <a href={entry.videoUrl} target="_blank" rel="noreferrer nofollow" className="text-sm font-semibold text-brand-strong">Watch video</a>}
      </div>
    </article>
  );
}

const PLACE_ORDER = ["WINNER", "RUNNER_UP", "THIRD_PLACE"];
const placeRank = (row) => { const rank = PLACE_ORDER.indexOf(row.placement); return rank < 0 ? PLACE_ORDER.length : rank; };
/** Wins first; newest first within the same place (they arrive newest first). */
const bestFirst = (rows) => [...rows].sort((a, b) => placeRank(a) - placeRank(b));

export default async function StudentPortfolioPage({ params }) {
  const resolvedParams = await params;
  const data = await getPortfolioData(resolvedParams.id);

  if (!data) notFound();

  const { student, publicProfile, khoj, points, achievements, writings, portfolio, journey, stats } = data;
  const hasJourney = Array.isArray(journey) && journey.length > 0;
  const writingGroups = groupWritingsBySchool(writings, journey);
  const name = student.name || "Student";
  const schoolId = student.school?._id ? String(student.school._id) : "";
  // Joined without a school: nobody has confirmed who they are or where they
  // study, so the page never says "verified" about them.
  const independent = !schoolId;
  const schoolName = student.school?.schoolName || INDEPENDENT_STUDENT_LABEL;
  // Only what there is: never a zero.
  const counts = [
    [stats.certificates, "certificate", "certificates"],
    [stats.wins, "win", "wins"],
    [stats.writings, "published writing", "published writings"],
  ].filter(([count]) => count > 0);

  return (
    <main className="min-h-screen bg-surface-2 pb-24 text-ink">
      <PublicSiteNav active="schools" />

      <div className="mx-auto max-w-5xl space-y-4 px-0 py-4 sm:px-6 sm:py-5">
        <section className="card flex flex-col items-center gap-5 p-5 text-center sm:flex-row sm:items-start sm:p-6 sm:text-left">
          <PersonPhoto name={name} url={student.photoUrl} size={112} />
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-semibold leading-tight text-ink [overflow-wrap:anywhere]">{name}</h1>
            <p className="mt-1 text-muted">
              {student.grade}{student.grade && "\u00a0· "}
              {schoolId ? <Link href={`/schools/${schoolId}`} className="hover:text-brand-strong">{schoolName}</Link> : schoolName}
            </p>
            {publicProfile.headline && <p className="mt-3 font-semibold text-ink [overflow-wrap:anywhere]">{publicProfile.headline}</p>}
            {publicProfile.bio && <div className="mt-2 [overflow-wrap:anywhere]"><ExpandableStoryText text={publicProfile.bio} limit={120} /></div>}
            {counts.length > 0 && (
              <p className="mt-4 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-muted sm:justify-start">
                {counts.map(([count, one, many]) => <span key={one}><strong className="text-lg text-ink">{count}</strong> {count === 1 ? one : many}</span>)}
              </p>
            )}
          </div>
          <div className="flex flex-col items-center gap-2 sm:max-w-52 sm:items-end">
            {student.status === "INDEPENDENT" && <ContactParentButton studentId={String(student._id)} />}
            <PublicShareButton
              href={`/students/${student._id}`}
              label="Share"
              className="btn btn-secondary btn-sm inline-flex items-center gap-2"
            />
          </div>
        </section>

        {points.total > 0 && (
          <section className="card p-5">
            <h2 className="text-lg font-semibold text-ink"><span className="text-3xl tabular-nums">{points.total}</span> {points.total === 1 ? "point" : "points"}</h2>
            <div className="mt-2"><PointsList parts={points.parts} /></div>
          </section>
        )}

        {achievements.length > 0 && (
          <section className="card p-5">
            <h2 className="text-lg font-semibold text-ink">Achievements</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {bestFirst(achievements).map((achievement) => <AchievementRow key={String(achievement._id)} achievement={achievement} />)}
            </div>
          </section>
        )}

        {khoj.words > 0 && (
          <section className="card p-5">
            <h2 className="text-lg font-semibold text-ink">Saved {khoj.words} old {khoj.words === 1 ? "word" : "words"} of Nepal</h2>
            <p className="mt-1 text-sm text-muted">Praavyo Khoj{khoj.level && `, ${khoj.level}`}</p>
            <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
              {khoj.latest.map(({ word, meaning }) => <div key={word} className="min-w-0 [overflow-wrap:anywhere]"><dt className="font-semibold text-ink">{word}</dt><dd className="m-0 text-sm text-body">{meaning}</dd></div>)}
            </dl>
          </section>
        )}

        {writings.length > 0 && (
          <section className="card p-5">
            <h2 className="text-lg font-semibold text-ink">Published writing</h2>
            <div className="mt-4 space-y-4">
              {writingGroups.map((group) => (
                <div key={group.key}>
                  {/* Named only when the work spans more than one school. */}
                  {writingGroups.length > 1 && <h3 className="mb-3 border-b border-line pb-2 text-sm font-semibold text-ink">{group.schoolName}</h3>}
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {group.writings.map((writing) => <WritingCard key={String(writing._id)} writing={writing} />)}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {portfolio.length > 0 && (
          <section id="portfolio" className="card scroll-mt-20 p-5">
            <h2 className="text-lg font-semibold text-ink">Portfolio</h2>
            <div className="mt-4 grid gap-4 md:grid-cols-2">{portfolio.map((entry) => <PortfolioCard key={entry.id} entry={entry} />)}</div>
          </section>
        )}

        {/* school journey */}
        {hasJourney && journey.length > 1 && (
          <section className="card p-5 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="inline-flex items-center gap-2 text-lg font-semibold text-ink">
                <FaGraduationCap className="text-brand-strong" />
                School Journey
              </h2>
              <span className="badge badge-neutral text-xs">
                {stats.schools} {stats.schools === 1 ? "school" : "schools"}
              </span>
            </div>
            <ol className="relative mt-4 space-y-4 border-l border-line pl-6">
              {journey.map((entry, index) => {
                const isCurrent = entry.status === "CURRENT";
                return (
                  <li
                    key={`${entry.schoolId}-${entry.academicYearStart}-${index}`}
                    className="relative"
                  >
                    <span
                      className={`absolute top-1.5 flex h-4 w-4 items-center justify-center rounded-full border border-line shadow-card ${
                        isCurrent ? "bg-success" : "bg-brand"
                      }`}
                      style={{ left: "-31px" }}
                    />
                    <div className="card flex items-start gap-3 p-4">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-surface text-brand-strong shadow-card">
                        <FaGraduationCap />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-ink">
                          {entry.schoolName}
                        </p>
                        <p className="mt-0.5 text-xs text-muted">
                          {entry.grade}
                          {displayAcademicYear(entry)
                            ? `\u00a0· ${displayAcademicYear(entry)}`
                            : ""}
                        </p>
                        <EnrollmentRange
                          entry={entry}
                          className="mt-1 block text-xs font-semibold text-brand-strong"
                        />
                      </div>
                      {isCurrent && (
                        <span className="badge badge-success uppercase">
                          Current
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {/* Nobody has confirmed an independent student, so never "verified". */}
        <p className="flex items-center justify-center gap-2 px-4 text-center text-sm text-muted">
          <FaCheckCircle aria-hidden size={16} className="shrink-0" />
          {independent
            ? <span>Each certificate has a code. <Link href="/verify" className="font-semibold text-brand-strong">Check a certificate</Link></span>
            : "Certificates and published writing verified by Praavyo"}
        </p>
      </div>
    </main>
  );
}
