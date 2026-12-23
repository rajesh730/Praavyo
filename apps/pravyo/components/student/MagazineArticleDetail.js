"use client";

import { PenTool as FaPenNib } from "lucide-react";
import WritingContent from "@/components/writing/WritingContent";
import { WritingCover, WritingTags } from "@/components/writing/WritingMedia";
import { MagazineArticleMeta } from "@/components/student/MagazineArticleCard";

function MagazineArt() {
  return (
    <div className="card surface-brand relative min-h-72 overflow-hidden p-6">
      <div className="card absolute left-10 top-10 h-32 w-44 rotate-[-8deg] shadow-pop" />
      <div className="card absolute left-32 top-16 h-32 w-44 rotate-[8deg] shadow-pop" />
      <div className="absolute bottom-12 right-16 h-1.5 w-48 rotate-[-18deg] rounded-full bg-surface" />
      <div className="absolute bottom-20 right-24 h-1.5 w-32 rotate-[-18deg] rounded-full bg-surface" />
      <FaPenNib className="absolute bottom-12 left-12 text-2xl text-white" />
    </div>
  );
}

export default function MagazineArticleDetail({ article, student = null }) {
  return (
    <article className="card overflow-hidden shadow-pop">
      <div className="grid gap-4 p-5 md:p-6 xl:grid-cols-[1fr_0.72fr]">
        <div className="min-w-0">
          <h1 className="max-w-4xl font-semibold leading-tight text-ink md:text-2xl">
            {article.title}
          </h1>
          <MagazineArticleMeta
            article={article}
            showIssue
            className="mt-4 gap-4 text-sm font-normal"
          />
          {student && (
            <p className="mt-3 text-sm text-muted sm:block">
              Reading as {student.name} - {student.grade} - Roll{" "}
              {student.rollNumber || "-"}
            </p>
          )}
        </div>

        <div className="sm:block">
          {article.coverImage?.url ? (
            <WritingCover
              coverImage={article.coverImage}
              title={article.title}
              className="aspect-[16/9] min-h-72"
            />
          ) : (
            <MagazineArt />
          )}
        </div>
      </div>

      <div className="border-t border-line-strong bg-surface px-5 py-6 md:px-6">
        <WritingTags tags={article.tags} className="mx-auto mb-4 max-w-3xl" />
        <WritingContent
          content={article.content}
          className="mx-auto max-w-3xl text-base leading-7 text-ink md:text-lg"
        />
      </div>
    </article>
  );
}
