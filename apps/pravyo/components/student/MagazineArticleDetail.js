"use client";

import Link from "next/link";
import AppDate from "@/components/common/AppDate";
import { writtenIn } from "@/lib/writing/writtenIn";
import WritingContent from "@/components/writing/WritingContent";
import { WritingCover, WritingTags } from "@/components/writing/WritingMedia";

function minutesToRead(content = "") {
  const words = String(content || "").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}

/**
 * One piece of writing, ready to read: title, writer, picture, text. `top` is
 * the way back, `writerHref` the page of the writer, `follow` the button; what follows the
 * text is given inside.
 */
export default function MagazineArticleDetail({ article, top, writerHref, follow, children }) {
  const grade = writtenIn(article);
  const writer = article.authorStudent?.name || "Student";
  return (
    <article className="card mx-auto max-w-3xl p-4 sm:p-6">
      {top && <div className="mb-3">{top}</div>}
      <h1 className="leading-tight">{article.title}</h1>
      <p className="mt-1.5 text-sm text-muted">
        {writerHref ? <Link href={writerHref} className="font-semibold text-brand-strong">{writer}</Link> : <span className="font-semibold text-ink">{writer}</span>}
        {grade && `\u00a0· ${grade}`}
        {article.publishedAt && <>&nbsp;· <AppDate value={article.publishedAt} /></>}
        {`\u00a0· ${minutesToRead(article.content)} min read`}
        {article.magazineIssue?.title && `\u00a0· ${article.magazineIssue.title}`}
      </p>
      {follow && <div className="mt-2">{follow}</div>}
      <WritingCover coverImage={article.coverImage} title={article.title} className="mt-4" imageClassName="max-h-[28rem] w-full object-contain" />
      <WritingContent content={article.content} className="mt-4 text-base leading-7 text-ink md:text-lg" />
      <WritingTags tags={article.tags} className="mt-5" />
      {children}
    </article>
  );
}
