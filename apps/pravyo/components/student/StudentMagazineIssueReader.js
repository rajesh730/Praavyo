"use client";
/* eslint-disable react-hooks/set-state-in-effect -- these effects start async issue/article loading. */

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import AlertBanner from "@/components/ui/AlertBanner";
import { WritingCardsSkeleton } from "@/components/public/PublicSkeletons";
import { IssueContents } from "@/components/writing/MagazineIssue";

export default function StudentMagazineIssueReader({
  issueId,
  apiBasePath = "/api/student/magazine-issues",
  backHref = "/student/magazine",
  backHrefPattern = "",
  backLabel = "Back to magazines",
  articleHrefPrefix = "/student/magazine/",
  // Inside a dashboard the phone's top bar already has a Back arrow.
  onPublicPage = false,
}) {
  const [issue, setIssue] = useState(null);
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const res = await fetch(`${apiBasePath}/${issueId}`, {
        cache: "no-store",
      });
      const payload = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(payload.message || "Failed to load magazine");
      }

      setIssue(payload.issue || null);
      setArticles(Array.isArray(payload.articles) ? payload.articles : []);
    } catch (loadError) {
      setError(loadError.message || "Failed to load magazine");
    } finally {
      setLoading(false);
    }
  }, [apiBasePath, issueId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <div role="status" aria-label="Loading"><WritingCardsSkeleton /></div>;
  if (error || !issue) {
    return <AlertBanner type="error" title="Unable to open magazine" message={error || "Magazine not found."} />;
  }

  return (
    <div>
      <Link
        href={backHrefPattern && issue.schoolId ? backHrefPattern.replace("{schoolId}", issue.schoolId) : backHref}
        className={`mb-3 items-center gap-1.5 text-sm font-semibold text-brand-strong ${onPublicPage ? "inline-flex" : "hidden lg:inline-flex"}`}
      >
        <ArrowLeft aria-hidden size={16} /> {backLabel}
      </Link>
      <IssueContents issue={issue} articles={articles} hrefFor={(article) => `${articleHrefPrefix}${article.id}`} />
    </div>
  );
}
