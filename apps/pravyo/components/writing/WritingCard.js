"use client";

import Link from "next/link";
import AppDate from "@/components/common/AppDate";
import { WritingPreview } from "@/components/writing/WritingContent";
import { WritingCover } from "@/components/writing/WritingMedia";

const initials = (name) => name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

/** "Grade 4": the grade it was written in, else the writer's grade now. */
export function writtenIn(article) {
  const grade = String(article.authorGrade || article.authorStudent?.grade || "").trim();
  return /^\d+$/.test(grade) ? `Grade ${grade}` : grade;
}

/** "#nature #school #home +2" */
function hashtagLine(tags = []) {
  const left = tags.length - 3;
  return tags.slice(0, 3).map((tag) => `#${tag}`).join(" ") + (left > 0 ? ` +${left}` : "");
}

/**
 * One piece of student writing in a list: who wrote it, its title and its first
 * lines. A tap anywhere opens it: `href` for a page, `onOpen` to read it here.
 * `article.schoolName` is for a list of many schools.
 */
export default function WritingCard({ article, href, onOpen }) {
  const writer = article.authorStudent?.name || "Student";
  const about = [writtenIn(article), article.schoolName].filter(Boolean).join("\u00a0· ");
  const Card = href ? Link : "button";

  return (
    <Card
      {...(href ? { href } : { type: "button", onClick: () => onOpen(article) })}
      className="card block w-full p-4 text-left text-ink no-underline transition-colors hover:border-brand-line hover:bg-surface-2"
    >
      <span className="flex items-center gap-2.5">
        <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-strong">
          {initials(writer)}
        </span>
        <span className="min-w-0 flex-1 text-xs text-muted">
          <span className="block truncate text-sm font-semibold text-ink">{writer}</span>
          {about}
          {about && article.publishedAt && "\u00a0· "}
          {article.publishedAt && <AppDate value={article.publishedAt} />}
        </span>
      </span>
      <span className="mt-3 flex items-start gap-3">
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 font-semibold leading-snug">{article.title || "Student writing"}</span>
          <WritingPreview content={article.content} maxLength={220} preserveFormatting={false} className="mt-1 line-clamp-3 text-sm leading-6 text-muted" />
        </span>
        <WritingCover coverImage={article.coverImage} title={article.title} className="h-20 w-20 shrink-0 sm:h-24 sm:w-36" />
      </span>
      {article.tags?.length > 0 && <span className="mt-2 block truncate text-xs text-muted">{hashtagLine(article.tags)}</span>}
    </Card>
  );
}
