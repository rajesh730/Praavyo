/* eslint-disable @next/next/no-img-element -- portfolio media URLs are runtime-controlled media endpoints. */
import Link from "next/link";
import { notFound } from "next/navigation";
import { BriefcaseBusiness, CheckCircle2, ExternalLink, GraduationCap, LockKeyhole } from "lucide-react";
import mongoose from "mongoose";
import Teacher from "@/models/Teacher";
import "@/models/User";
import TeacherMembership from "@pravyo/db/models/TeacherMembership";
import PortfolioEntry from "@pravyo/db/models/PortfolioEntry";
import "@/models/MediaAsset";
import PublicSiteNav from "@/components/public/PublicSiteNav";
import PublicShareButton from "@/components/public/PublicShareButton";
import { Initials } from "@/components/teacher/workspace/ui";
import { portfolioKindLabel } from "@/lib/portfolio/portfolioKinds";
import { attachCertificates } from "@/lib/portfolio/portfolioCertificates";
import { serializeTeacherPublicProfile } from "@/lib/portfolio/teacherPublicProfile";

export const dynamic = "force-dynamic";

const STATUS = {
  ACTIVE: { label: "Teaching now", className: "badge badge-success text-xs" },
  INACTIVE: { label: "On hold", className: "badge badge-warning text-xs" },
  LEFT: { label: "Former school", className: "badge badge-neutral text-xs" },
};

function monthYear(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en", { month: "short", year: "numeric" }).format(date);
}

function period(row) {
  const start = monthYear(row.dateOfJoining || row.createdAt);
  const end = row.status === "LEFT" ? monthYear(row.leftAt) : "Present";
  return [start, end].filter(Boolean).join(" – ");
}

async function getTeacherProfile(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;

  const teacher = await Teacher.findOne({ _id: id, isDeleted: { $ne: true } })
    .select("_id name subject publicProfile isDeleted")
    .lean();
  const publicProfile = serializeTeacherPublicProfile(teacher);
  if (!teacher || publicProfile.visibility !== "PUBLIC") return null;

  const [memberships, entries] = await Promise.all([
    TeacherMembership.find({ teacher: teacher._id })
      .select("school status designation employmentType dateOfJoining leftAt createdAt")
      .populate("school", "schoolName name")
      .lean(),
    PortfolioEntry.find({
      ownerType: "TEACHER",
      teacher: teacher._id,
      visibility: "PUBLIC",
      isDeleted: { $ne: true },
    })
      .select("student teacher certificate kind customKind title organisation description skills startDate endDate link videoUrl media verification createdAt")
      .populate("verification.teacher", "name")
      .populate("verification.school", "schoolName name")
      .populate("media", "_id")
      .sort({ startDate: -1, createdAt: -1 })
      .lean(),
  ]);

  const schools = memberships
    .map((row) => ({
      id: String(row._id),
      schoolName: row.school?.schoolName || row.school?.name || "School",
      status: row.status,
      designation: row.designation || "Teacher",
      employmentType: row.employmentType || "",
      period: period(row),
    }))
    .sort((a, b) => (a.status === "LEFT" ? 1 : -1) - (b.status === "LEFT" ? 1 : -1));

  return {
    id: String(teacher._id),
    name: teacher.name || "Teacher",
    subject: teacher.subject || "",
    profile: publicProfile,
    schools,
    entries: (await attachCertificates(entries)).map((entry) => ({
      id: String(entry._id),
      kind: entry.kind || "OTHER",
      customKind: entry.customKind || "",
      certificateUrl: entry.certificateInfo?.publicUrl || "",
      title: entry.title || "",
      organisation: entry.organisation || "",
      description: entry.description || "",
      skills: Array.isArray(entry.skills) ? entry.skills : [],
      startDate: entry.startDate || null,
      endDate: entry.endDate || null,
      link: entry.link || "",
      videoUrl: entry.videoUrl || "",
      media: Array.isArray(entry.media) ? entry.media.map((asset) => ({ id: String(asset?._id || asset), url: `/api/media/r2/${asset?._id || asset}` })) : [],
      trust: entry.verification?.status === "VERIFIED" ? "VERIFIED" : "SELF_ADDED",
    })),
  };
}

export async function generateMetadata({ params }) {
  const resolvedParams = await params;
  const data = await getTeacherProfile(resolvedParams.id);
  if (!data) return { title: "Teacher profile not found" };

  const description = data.profile.headline || data.profile.bio || `Professional portfolio and teaching journey of ${data.name}.`;
  return {
    title: `${data.name} — Teacher portfolio`,
    description,
    alternates: { canonical: `/teachers/${data.id}` },
    robots: { index: false, follow: false },
    openGraph: {
      title: `${data.name} — Teacher portfolio`,
      description,
      url: `/teachers/${data.id}`,
      type: "profile",
      siteName: "Praavyo",
    },
  };
}

function EntryCard({ entry }) {
  const start = monthYear(entry.startDate);
  const end = monthYear(entry.endDate);
  const dates = start && end && start !== end ? `${start} – ${end}` : start || end;
  return (
    <article className="card h-full p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="badge badge-brand text-xs">{portfolioKindLabel(entry)}</span>
        <span className={entry.trust === "VERIFIED" ? "badge badge-success text-xs" : "badge badge-neutral text-xs"}>
          {entry.trust === "VERIFIED" ? "Verified" : "Self-added"}
        </span>
      </div>
      <h3 className="mt-2 font-semibold text-ink">{entry.title}</h3>
      <p className="mt-1 text-sm text-muted">{[entry.organisation, dates].filter(Boolean).join(" · ")}</p>
      {entry.description && <p className="mt-3 whitespace-pre-line text-sm leading-6 text-body">{entry.description}</p>}
      {entry.skills?.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{entry.skills.map((skill) => <span key={skill} className="badge badge-neutral text-xs">{skill}</span>)}</div>}
      {entry.media?.length > 0 && <div className="mt-3 grid grid-cols-2 gap-2">{entry.media.map((media) => <img key={media.id} src={media.url} alt={`${entry.title} evidence`} className="h-28 w-full rounded-control object-cover" loading="lazy" />)}</div>}
      {entry.certificateUrl && <a href={entry.certificateUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-strong">View certificate</a>}
      {entry.link && (
        <a href={entry.link} target="_blank" rel="noreferrer nofollow" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-strong">
          <ExternalLink aria-hidden size={14} /> View supporting link
        </a>
      )}
      {entry.videoUrl && <a href={entry.videoUrl} target="_blank" rel="noreferrer nofollow" className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-strong">Watch video</a>}
    </article>
  );
}

export default async function TeacherPublicProfilePage({ params }) {
  const resolvedParams = await params;
  const data = await getTeacherProfile(resolvedParams.id);
  if (!data) notFound();

  return (
    <main className="min-h-screen bg-surface-2 pb-24 text-ink">
      <PublicSiteNav active="home" searchPlaceholder="Search Praavyo" />
      <div className="mx-auto max-w-5xl space-y-4 px-0 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 text-xs text-muted sm:px-0">
          <div className="flex items-center gap-2">
            <Link href="/" className="hover:text-brand-strong">Home</Link>
            <span>/</span>
            <span>{data.name}</span>
          </div>
          <PublicShareButton
            href={`/teachers/${data.id}`}
            title={`${data.name} — Teacher portfolio`}
            label="Share portfolio"
            className="inline-flex items-center gap-2 rounded-control border border-line bg-surface px-3 py-2 text-brand-strong shadow-card transition-colors hover:bg-surface"
          />
        </div>

        <section className="card overflow-hidden shadow-pop">
          <div className="surface-brand px-5 py-7 sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="badge badge-neutral inline-flex items-center gap-2 text-xs">
                <CheckCircle2 aria-hidden size={14} /> Public teacher portfolio
              </span>
              <span className="text-sm font-semibold">{data.entries.length} public {data.entries.length === 1 ? "record" : "records"}</span>
            </div>
          </div>
          <div className="px-5 pb-6 sm:px-6">
            <div className="card -mt-5 p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <Initials name={data.name} large />
                <div className="min-w-0 flex-1">
                  <h1 className="text-3xl font-semibold leading-tight text-ink">{data.name}</h1>
                  <p className="mt-1 text-sm text-muted">{data.profile.headline || data.subject || "Teacher"}</p>
                  {data.profile.bio && <p className="mt-4 max-w-3xl whitespace-pre-line text-sm leading-6 text-body">{data.profile.bio}</p>}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="inline-flex items-center gap-2 text-lg font-semibold text-ink"><BriefcaseBusiness className="text-brand-strong" /> Teaching journey</h2>
            <span className="badge badge-neutral text-xs">{data.schools.length} {data.schools.length === 1 ? "school" : "schools"}</span>
          </div>
          {data.schools.length === 0 ? (
            <p className="mt-4 rounded-card border border-dashed border-line-strong p-4 text-sm text-muted">No school history has been published yet.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {data.schools.map((school) => {
                const badge = STATUS[school.status] || STATUS.LEFT;
                return (
                  <li key={school.id} className="flex flex-wrap items-start justify-between gap-3 py-4 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{school.schoolName}</p>
                      <p className="mt-1 text-sm text-muted">{[school.designation, school.employmentType, school.period].filter(Boolean).join(" · ")}</p>
                    </div>
                    <span className={badge.className}>{badge.label}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section id="portfolio" className="card scroll-mt-20 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="inline-flex items-center gap-2 text-lg font-semibold text-ink"><GraduationCap className="text-brand-strong" /> Professional portfolio</h2>
            <span className="badge badge-brand text-xs">{data.entries.length} public</span>
          </div>
          {data.entries.length === 0 ? (
            <p className="mt-4 rounded-card border border-dashed border-line-strong p-4 text-sm text-muted">No public portfolio entries yet.</p>
          ) : (
            <div className="mt-4 grid gap-4 md:grid-cols-2">{data.entries.map((entry) => <EntryCard key={entry.id} entry={entry} />)}</div>
          )}
        </section>

        <p className="inline-flex items-center gap-2 px-1 text-xs text-muted"><LockKeyhole aria-hidden size={14} /> This profile is controlled by the teacher. Private account details and private entries are not shown.</p>
      </div>
    </main>
  );
}
