"use client";

import { Feather } from "lucide-react";
import useShowMore from "@pravyo/ui/showMore";
import AlertBanner from "@/components/ui/AlertBanner";
import EmptyState from "@/components/shared/EmptyState";
import LoadingState from "@/components/ui/LoadingState";
import LikeBar from "@/components/social/LikeBar";
import WritingCard from "@/components/writing/WritingCard";
import useStudentReadingSurface from "@/lib/client/useStudentReadingSurface";

const NONE = [];

// Students read it at /student/school-wall; teachers read the same wall of
// their current school at /teacher/school-wall (no student nav, no badge).
export default function SchoolWallFeed({
  endpoint = "/api/student/school-wall",
  surface = "student.schoolWall",
  articleHrefPrefix = "/student/school-wall/",
  feedLayout = false,
}) {
  const { data, loading, error, reload } = useStudentReadingSurface({ endpoint, surface });
  const [shown, more] = useShowMore(data?.items || NONE, 10);

  if (loading) return <LoadingState title="Opening School Wall" message="Loading the latest student writing." />;
  if (error) return <AlertBanner type="error" title="Unable to load School Wall" message={error} />;

  return (
    <div>
      {/* The tab above already shows this name. */}
      <h1 className="sr-only">School Wall</h1>
      {shown.length === 0 ? (
        <EmptyState icon={Feather} title="No writing on the Wall yet" description="Published writing appears here." />
      ) : (
        <div className={feedLayout ? "grid gap-4" : "grid gap-3 lg:grid-cols-2"}>
          {shown.map((article) => <WritingCard key={article.id} article={article} href={`${articleHrefPrefix}${article.id}`} feedLayout={feedLayout} onFollow={() => reload({ silent: true })} below={article.social && (
            <LikeBar id={article.id} title={article.title} writerName={String(article.authorStudent?.name || "Student").split(" ")[0]} social={article.social} commentsHref={`${articleHrefPrefix}${article.id}#comments`} onChange={article.social.own ? undefined : () => reload({ silent: true })} />
          )} />)}
        </div>
      )}
      {more}
    </div>
  );
}
