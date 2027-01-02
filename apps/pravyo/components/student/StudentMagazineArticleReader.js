"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect starts async article loading. */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Search } from "lucide-react";
import FollowButton from "@/components/chat/FollowButton";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import MagazineArticleDetail from "@/components/student/MagazineArticleDetail";
import WritingSocial from "@/components/social/WritingSocial";
import WritingCard from "@/components/writing/WritingCard";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";

export default function StudentMagazineArticleReader({
  articleId,
  apiBasePath = "/api/student/magazine",
  backHref = "/student/magazine",
  backLabel = "Back to magazine",
  issueHrefPrefix = "/student/magazine/issues/",
  relatedHrefPrefix = "/student/magazine/",
  relatedTitle = "More writing",
  // Inside a dashboard the phone's top bar already has a Back arrow.
  onPublicPage = false,
  // Like, comment and share, for someone signed in: "STUDENT" or "TEACHER".
  reader = "",
}) {
  const [article, setArticle] = useState(null);
  const [relatedArticles, setRelatedArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(
    async ({ silent = false } = {}) => {
      try {
        if (!silent) setLoading(true);
        setError("");
        const res = await fetch(`${apiBasePath}/${articleId}`, {
          cache: "no-store",
        });
        const payload = await res.json().catch(() => ({}));

        if (!res.ok) {
          throw new Error(payload.message || "Failed to load article");
        }

        setArticle(payload.article || null);
        setRelatedArticles(
          Array.isArray(payload.relatedArticles) ? payload.relatedArticles : []
        );
      } catch (loadError) {
        setError(loadError.message || "Failed to load article");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [apiBasePath, articleId]
  );

  useEffect(() => {
    void load();
  }, [load]);

  useRealtimeChannel(
    ["student-notifications", "work-indicators"],
    useCallback(() => {
      void load({ silent: true });
    }, [load])
  );

  if (loading) {
    return (
      <LoadingState
        title="Opening writing"
        message="Loading the full text."
      />
    );
  }

  if (error || !article) {
    return (
      <AlertBanner
        type="error"
        title="Unable to open this writing"
        message={error || "Article not found."}
      />
    );
  }

  const issueBackHref = article.magazineIssue?.id
    ? `${issueHrefPrefix}${article.magazineIssue.id}`
    : backHref;

  return (
    <div className="space-y-4">
      <Link
        href={issueBackHref}
        className={`items-center gap-1.5 text-sm font-semibold text-brand-strong ${onPublicPage ? "inline-flex" : "hidden lg:inline-flex"}`}
      >
        <ArrowLeft aria-hidden size={16} /> {article.magazineIssue?.id ? "Back" : backLabel}
      </Link>

      <MagazineArticleDetail article={article} writerHref={article.writer?.href} follow={article.writer?.state && <FollowButton person={article.writer.id} name={article.authorStudent?.name || "Student"} start={article.writer.state} plain />}>
        {article.topic && <Link href={`/student/khoj/research/${article.topic.id}`} className="mt-5 inline-flex min-h-10 items-center gap-2 font-semibold text-brand-strong"><Search aria-hidden size={16} className="shrink-0" /> Research: {article.topic.title}</Link>}
      </MagazineArticleDetail>

      {reader && <WritingSocial key={article.id} id={article.id} teacher={reader === "TEACHER"} />}

      {relatedArticles.length > 0 && (
        <section>
          <h2 className="mb-2">{relatedTitle}</h2>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {relatedArticles.map((related) => (
              <WritingCard key={related.id} article={related} href={`${relatedHrefPrefix}${related.id}`} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
