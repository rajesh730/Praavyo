import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import mongoose from "mongoose";
import PublicPage from "@/components/public/PublicPage";
import PublicPageTop from "@/components/public/PublicPageTop";
import SchoolLogoMark from "@/components/public/SchoolLogoMark";
import StructuredData from "@/components/public/StructuredData";
import MagazineArticleDetail from "@/components/student/MagazineArticleDetail";
import WritingCard from "@/components/writing/WritingCard";
import { stripWritingMarkup } from "@/components/writing/WritingContent";
import { serializeWritingImage } from "@/components/writing/WritingMedia";
import connectDB from "@/lib/infrastructure/db";
import { pageDescription, pageTitle } from "@/lib/public/pageDescription";
import { publicStudentHref } from "@/lib/public/publicStudent";
import { loadPublicWritings, publicWriting } from "@/lib/public/publicWritings";
import { writingData } from "@/lib/public/structuredData";
import { forReaders } from "@/lib/writing/hidePhones";
import { getAuthoredSchoolName } from "@/lib/writing/writingProvenance";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";
import SchoolShowcaseProfile from "@/models/SchoolShowcaseProfile";
import "@/models/Student";
import "@/models/User";

export const revalidate = 60;

// Prerender nothing at build; cache each visited writing on demand.
export async function generateStaticParams() {
  return [];
}

const getWriting = cache(async (id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) return null;
  await connectDB();
  const written = await SchoolMagazineArticle.findOne({ ...(await publicWriting()), _id: id })
    .populate({ path: "authorStudent", select: "name grade school status isDeleted publicProfile.visibility", populate: { path: "school", select: "schoolName" } })
    .populate("school", "schoolName")
    .lean();
  if (!written) return null;
  const article = forReaders(written);

  const { authorStudent: writer, school } = article;
  const [profile, ofSchool] = await Promise.all([
    school && SchoolShowcaseProfile.findOne({ school: school._id, visibility: "PUBLIC" }).select("logoUrl coverImageUrl").lean(),
    school ? loadPublicWritings({ _id: { $ne: article._id }, school: school._id }, 4) : [],
  ]);
  const writerHref = publicStudentHref(writer);
  const now = writer?.school;
  return {
    article: {
      id: String(article._id),
      title: article.title,
      content: article.content,
      coverImage: serializeWritingImage(article.coverImage),
      tags: article.tags,
      publishedAt: new Date(article.publishedAt || article.updatedAt).toISOString(),
      authorGrade: article.authorGrade || "",
      authorStudent: writer ? { name: writer.name, grade: writer.grade } : null,
    },
    writerHref,
    // Where the writer learns today is theirs to show: only with a public profile.
    nowAt: writerHref && now && String(now._id) !== String(school?._id) ? { id: String(now._id), name: now.schoolName } : null,
    school: school && { id: String(school._id), name: getAuthoredSchoolName(article, school.schoolName), logoUrl: profile?.logoUrl || profile?.coverImageUrl || "" },
    ofSchool,
    ofOthers: ofSchool.length ? [] : await loadPublicWritings({ _id: { $ne: article._id } }, 4),
  };
});

export async function generateMetadata({ params }) {
  const { id } = await params;
  const writing = await getWriting(id);
  if (!writing) return { title: "Writing not found" };

  const { article } = writing;
  const description = pageDescription(stripWritingMarkup(article.content || ""), "Written by a school student in Nepal and published on Praavyo.");
  const url = `/writings/${id}`;
  return {
    title: pageTitle(article.title),
    description,
    alternates: { canonical: url },
    openGraph: {
      title: article.title, description, url, type: "article", siteName: "Praavyo",
      publishedTime: article.publishedAt, authors: [article.authorStudent?.name || "a student"],
    },
    twitter: { card: "summary_large_image", title: article.title, description },
  };
}

export default async function PublicWritingPage({ params }) {
  const { id } = await params;
  const writing = await getWriting(id);
  if (!writing) notFound();

  const { article, writerHref, nowAt, school, ofSchool, ofOthers } = writing;
  const more = ofSchool.length ? ofSchool : ofOthers;
  return (
    <PublicPage active="home">
      <StructuredData data={writingData({ article, writerHref, school })} />
      <MagazineArticleDetail
        article={article}
        writerHref={writerHref}
        top={<PublicPageTop href="/student-voices" label="Student Voices" shareHref={`/writings/${article.id}`} title={article.title} />}
      >
        {nowAt && <Link href={`/schools/${nowAt.id}`} className="mt-4 inline-flex min-h-10 items-center text-sm font-semibold text-brand-strong">Now at {nowAt.name}</Link>}
        {school && (
          <Link href={`/schools/${school.id}`} className="list-row mt-5 rounded-control border border-line">
            <SchoolLogoMark imageUrl={school.logoUrl} name={school.name} className="h-11 w-11" shapeClassName="rounded-control" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm text-muted">Written at</span>
              <span className="block font-semibold text-ink">{school.name}</span>
            </span>
            <ChevronRight aria-hidden />
          </Link>
        )}
      </MagazineArticleDetail>

      {more.length > 0 && (
        <section className="mx-auto max-w-3xl">
          <h2 className="mb-2">{ofSchool.length ? `More from ${school.name}` : "More student writing"}</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {more.map((item) => <WritingCard key={item.id} article={ofSchool.length ? { ...item, schoolName: "" } : item} href={`/writings/${item.id}`} />)}
          </div>
        </section>
      )}
    </PublicPage>
  );
}
