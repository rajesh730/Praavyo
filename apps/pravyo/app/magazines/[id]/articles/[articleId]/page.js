import { cache } from "react";
import { notFound } from "next/navigation";
import mongoose from "mongoose";
import PublicPage from "@/components/public/PublicPage";
import StudentMagazineArticleReader from "@/components/student/StudentMagazineArticleReader";
import { stripWritingMarkup } from "@/components/writing/WritingContent";
import connectDB from "@/lib/infrastructure/db";
import MagazineIssue from "@/models/MagazineIssue";
import SchoolMagazineArticle from "@/models/SchoolMagazineArticle";

export const revalidate = 60;

// Prerender nothing at build; cache each visited article on demand.
export async function generateStaticParams() {
  return [];
}

/** The piece as search engines and shared links name it; the reader loads the rest. */
const getPiece = cache(async (issueId, articleId) => {
  if (!mongoose.Types.ObjectId.isValid(issueId) || !mongoose.Types.ObjectId.isValid(articleId)) return null;
  await connectDB();
  const issue = await MagazineIssue.findOne({ _id: issueId, status: "PUBLISHED", showOnHome: true }).select("school").lean();
  return issue && SchoolMagazineArticle.findOne({
    _id: articleId, school: issue.school, magazineIssue: issue._id, isMagazinePublished: true, isDeleted: { $ne: true },
  }).select("title content").lean();
});

export async function generateMetadata({ params }) {
  const { id, articleId } = await params;
  const piece = await getPiece(id, articleId);
  if (!piece) return { title: "Magazine writing not found" };
  return { alternates: { canonical: `/magazines/${id}/articles/${articleId}` }, title: piece.title, description: stripWritingMarkup(piece.content).replace(/\s+/g, " ").trim().slice(0, 160) };
}

export default async function PublicMagazineArticlePage({ params }) {
  const { id, articleId } = await params;
  if (!(await getPiece(id, articleId))) notFound();
  return (
    <PublicPage active="schools">
      <StudentMagazineArticleReader
        articleId={articleId}
        apiBasePath={`/api/public/magazines/${id}/articles`}
        backHref={`/magazines/${id}`}
        backLabel="Back to magazine"
        issueHrefPrefix="/magazines/"
        relatedHrefPrefix={`/magazines/${id}/articles/`}
        onPublicPage
      />
    </PublicPage>
  );
}
