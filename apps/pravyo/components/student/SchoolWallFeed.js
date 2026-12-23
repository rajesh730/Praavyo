"use client";

import Link from "next/link";
import { ChevronRight as FaChevronRight, Feather as FaFeatherAlt, Shield as FaShieldAlt } from "lucide-react";
import AlertBanner from "@/components/ui/AlertBanner";
import AppDate from "@/components/common/AppDate";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/ui/LoadingState";
import { WritingPreview } from "@/components/writing/WritingContent";
import { WritingCover, WritingTags } from "@/components/writing/WritingMedia";
import useStudentReadingSurface from "@/lib/client/useStudentReadingSurface";

function initials(name = "") {
  return String(name || "Student")
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function gradeLabel(grade) {
  if (!grade) return "Student";
  return /^grade\b/i.test(grade) ? grade : `Grade ${grade}`;
}

// Students read it at /student/school-wall; teachers read the same wall of
// their current school at /teacher/school-wall (no student nav, no badge).
export default function SchoolWallFeed({
  endpoint = "/api/student/school-wall",
  surface = "student.schoolWall",
  articleHrefPrefix = "/student/school-wall/",
}) {
  const { data, loading, error } = useStudentReadingSurface({ endpoint, surface });
  const items = data?.items || [];

  if (loading) {
    return (
      <LoadingState
        title="Opening School Wall"
        message="Loading the latest student writing."
      />
    );
  }
  if (error) {
    return (
      <AlertBanner type="error" title="Unable to load School Wall" message={error} />
    );
  }

  return (
    <div className="space-y-4 sm:space-y-4">
      <header className="card p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <span className="surface-brand flex h-10 w-10 shrink-0 items-center justify-center rounded-control text-white">
            <FaFeatherAlt />
          </span>
          <div>
            <p className="text-xs font-semibold text-brand-strong">
              Live student writing
            </p>
            <h1 className="mt-1 font-semibold text-ink">
              School Wall
            </h1>
          </div>
        </div>
      </header>

      {items.length === 0 ? (
        <EmptyState
          icon={FaFeatherAlt}
          title="No writing on the Wall yet"
          description="Published writing appears here."
        />
      ) : (
        <section className="card p-3 sm:p-5">
            <div className="space-y-4">
              {items.map((article) => {
                const author = article.authorStudent?.name || "Student";
                return (
                  <article
                    key={article.id}
                    className="card p-4 sm:p-5"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand-strong">
                        {initials(author)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink">
                          {author}
                        </p>
                        <p className="truncate text-xs text-muted">
                          <FaShieldAlt className="mr-1 inline text-brand" />
                          {gradeLabel(article.authorStudent?.grade)}
                          {article.publishedAt && (
                            <>
                              {" · "}
                              <AppDate value={article.publishedAt} />
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 flex items-start gap-4">
                      <div className="min-w-0 flex-1">
                        <h2 className="font-semibold text-ink">
                          {article.title || "Student writing"}
                        </h2>
                        <WritingPreview
                          content={article.content}
                          maxLength={300}
                          className="mt-2 line-clamp-4 text-sm leading-6 text-muted"
                        />
                      </div>
                      <WritingCover
                        coverImage={article.coverImage}
                        title={article.title}
                        className="h-24 w-28 shrink-0 sm:h-28 sm:w-40"
                      />
                    </div>
                    <WritingTags tags={article.tags} className="mt-3" />
                    <Link
                      href={`${articleHrefPrefix}${article.id}`}
                      className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-brand-strong"
                    >
                      Read writing <FaChevronRight />
                    </Link>
                  </article>
                );
              })}
            </div>
        </section>
      )}
    </div>
  );
}
