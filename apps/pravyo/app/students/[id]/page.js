import { cache } from "react";
import mongoose from "mongoose";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle, UserPlus } from "lucide-react";
import connectDB from "@/lib/infrastructure/db";
import Student from "@/models/Student";
import "@/models/User";
import CareerPage from "@/components/career/CareerPage";
import ContactParentButton from "@/components/public/ContactParentButton";
import PublicShareButton from "@/components/public/PublicShareButton";
import PublicSiteNav from "@/components/public/PublicSiteNav";
import { followNumbers } from "@/lib/chat/follows";
import { CAREER_FIELDS, loadCareerPage } from "@/lib/portfolio/careerPage";
import { publicStudentHref } from "@/lib/public/publicStudent";
import { plural } from "@/lib/shared/plural";

// Never cached between visits: a profile made private must close at once.
export const dynamic = "force-dynamic";

/** The public career page, or null. Once for each visit: the title needs it too. */
const openPage = cache(async (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const student = await Student.findOne({ _id: id, isDeleted: { $ne: true } }).select(CAREER_FIELDS).populate("school", "schoolName").lean();
  // A certificate or published writing never opens a profile by itself.
  return publicStudentHref(student) ? { ...await loadCareerPage(student), follow: await followNumbers(student) } : null;
});

export async function generateMetadata({ params }) {
  const page = await openPage((await params).id);
  if (!page) return { title: "Student profile not found" };

  const at = page.school?.name ? ` at ${page.school.name}` : "";
  const has = [
    page.awards.length && plural(page.awards.length, "certificate"),
    page.projects.length && plural(page.projects.length, "project"),
    page.writings.length && `${page.writings.length} published ${page.writings.length === 1 ? "piece" : "pieces"}`,
  ].filter(Boolean);
  const title = page.headline ? `${page.name}: ${page.headline}` : `${page.name}${at}`;
  const description = has.length ? `${page.name}${at}: ${has.join(", ")}, on Praavyo.` : `The school life and work of ${page.name}${at}, on Praavyo.`;
  const url = `/students/${page.id}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, type: "profile", siteName: "Praavyo" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function StudentPublicPage({ params }) {
  const page = await openPage((await params).id);
  if (!page) notFound();

  return (
    <main className="min-h-screen bg-surface-2 pb-24 text-ink">
      <PublicSiteNav active="schools" />
      <div className="mx-auto max-w-6xl px-3 py-4 sm:px-6 sm:py-5">
        <CareerPage
          page={page}
          actions={(
            <>
              {/* Signing in comes first, then the same profile inside Praavyo. */}
              {page.alone && <Link href={`/student/login?next=person-${page.id}`} className="btn btn-primary btn-sm inline-flex items-center gap-2"><UserPlus aria-hidden size={17} /> Follow</Link>}
              <Link href={`/student/login?next=person-${page.id}`} className="btn btn-secondary btn-sm inline-flex items-center gap-2"><MessageCircle aria-hidden size={17} /> Message</Link>
              {page.alone && <ContactParentButton studentId={page.id} />}
              <PublicShareButton href={`/students/${page.id}`} label="Share profile" className="btn btn-secondary btn-sm inline-flex items-center gap-2" />
            </>
          )}
        />
      </div>
    </main>
  );
}
