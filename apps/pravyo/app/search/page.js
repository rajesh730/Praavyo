import Link from "next/link";
import connectDB from "@/lib/infrastructure/db";
import User from "@/models/User";
import Student from "@/models/Student";
import SchoolShowcaseProfile from "@/models/SchoolShowcaseProfile";
import { PUBLIC_STUDENT } from "@/lib/public/publicStudent";
import { studentOfProfileId } from "@/lib/students/profileId";
import { profileIdPart } from "@/lib/students/profileIdRules";
import { ChevronRight } from "lucide-react";
import PublicPage from "@/components/public/PublicPage";
import SchoolLogoMark from "@/components/public/SchoolLogoMark";
import EmptyState from "@/components/shared/EmptyState";
import PageHeader from "@/components/ui/PageHeader";

export const dynamic = "force-dynamic";

// Search-result pages shouldn't be indexed (thin/duplicate); the canonical
// content lives on the portfolio/school pages, which are in the sitemap.
export const metadata = {
  title: "Search",
  description: "Find verified student portfolios and schools on Praavyo.",
  robots: { index: false, follow: true },
};

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function getInitials(value = "") {
  return (
    String(value)
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "?"
  );
}

async function runSearch(q) {
  await connectDB();
  const rx = new RegExp(escapeRegex(q), "i");

  // Schools are public only if they have a public showcase profile (mirrors the
  // schools directory gating).
  const publicProfiles = await SchoolShowcaseProfile.find({
    visibility: "PUBLIC",
  })
    .select("school logoUrl coverImageUrl")
    .lean();
  const publicSchoolIds = publicProfiles
    .map((profile) => profile.school)
    .filter(Boolean);
  const coverBySchool = new Map(
    publicProfiles.map((profile) => [
      String(profile.school),
      profile.logoUrl || profile.coverImageUrl || "",
    ])
  );

  const [byId, part] = [await studentOfProfileId(q), profileIdPart(q)];
  const [schoolDocs, students] = await Promise.all([
    publicSchoolIds.length
      ? User.find({
          _id: { $in: publicSchoolIds },
          role: "SCHOOL_ADMIN",
          schoolName: rx,
        })
          .select("schoolName schoolLocation")
          .limit(24)
          .lean()
      : [],
    // By name or ID, and only profiles that are open to the whole internet.
    Student.find({
      ...PUBLIC_STUDENT,
      $or: [{ name: rx }, ...(byId ? [{ _id: byId }] : []), ...(part ? [{ profileId: part }] : [])],
    })
      .select("name grade school")
      .populate("school", "schoolName")
      .limit(24)
      .lean(),
  ]);

  return {
    schools: schoolDocs.map((school) => ({
      id: String(school._id),
      name: school.schoolName || "School",
      location: school.schoolLocation || "",
      cover: coverBySchool.get(String(school._id)) || "",
    })),
    students: students.map((student) => ({
      id: String(student._id),
      name: student.name || "Student",
      grade: student.grade || "",
      school: student.school?.schoolName || "",
    })),
  };
}

function ResultList({ title, children }) {
  return (
    <section>
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      <ul className="list m-0 mt-2 list-none divide-y divide-line p-0">{children}</ul>
    </section>
  );
}

function ResultRow({ href, mark, name, about }) {
  return (
    <li>
      <Link href={href} className="list-row">
        {mark}
        <span className="min-w-0 flex-1">
          <span className="block break-words font-semibold text-ink">{name}</span>
          {about && <span className="block text-sm text-muted">{about}</span>}
        </span>
        <ChevronRight aria-hidden />
      </Link>
    </li>
  );
}

export default async function SearchPage({ searchParams }) {
  const q = String((await searchParams)?.q || "").trim();
  const { students, schools } = q ? await runSearch(q) : { students: [], schools: [] };

  return (
    <PublicPage active="search">
      <PageHeader title="Search" />
      <form action="/search" className="flex gap-2">
        <input name="q" type="search" defaultValue={q} autoFocus={!q} aria-label="Student or school name" placeholder="Student or school name" className="input min-w-0 flex-1" />
        <button type="submit" className="btn btn-primary">Search</button>
      </form>
      {q && students.length + schools.length === 0 && (
        <EmptyState title={`Nothing found for "${q}"`} description="Only public profiles can be found." />
      )}
      {students.length > 0 && (
        <ResultList title="Students">
          {students.map(({ id, name, grade, school }) => (
            <ResultRow
              key={id} href={`/students/${id}`} name={name} about={[grade, school].filter(Boolean).join("\u00a0· ")}
              mark={<span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-semibold text-brand-strong">{getInitials(name)}</span>}
            />
          ))}
        </ResultList>
      )}
      {schools.length > 0 && (
        <ResultList title="Schools">
          {schools.map(({ id, name, location, cover }) => (
            <ResultRow key={id} href={`/schools/${id}`} name={name} about={location} mark={<SchoolLogoMark imageUrl={cover} name={name} className="h-11 w-11" shapeClassName="rounded-control" />} />
          ))}
        </ResultList>
      )}
    </PublicPage>
  );
}
