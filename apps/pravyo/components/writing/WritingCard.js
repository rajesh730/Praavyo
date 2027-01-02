"use client";

import Link from "next/link";
import FollowButton from "@/components/chat/FollowButton";
import AppDate from "@/components/common/AppDate";
import { WritingPreview, stripWritingMarkup } from "@/components/writing/WritingContent";
import { WritingCover } from "@/components/writing/WritingMedia";
import { writtenIn } from "@/lib/writing/writtenIn";

const initials = (name) => name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();

/** "#nature #school #home +2" */
function hashtagLine(tags = []) {
  const left = tags.length - 3;
  return tags.slice(0, 3).map((tag) => `#${tag}`).join(" ") + (left > 0 ? ` +${left}` : "");
}

/**
 * One piece of student writing in a list: who wrote it, its title and its first
 * lines. A tap anywhere opens it: `href` for a page, `onOpen` to read it here.
 * `article.schoolName` is for a list of many schools, `badge` for the person who checks it.
 * `article.writer`: { id, href, state, canWrite }, where the name opens the profile and has Follow beside it.
 * `below`: buttons under a feed card, outside the link; `sharedBy`: who put it on the Wall.
 */
export default function WritingCard({ article, href, onOpen, badge, feedLayout = false, below, onFollow }) {
  const writer = article.authorStudent?.name || "Student";
  const about = [writtenIn(article), article.schoolName].filter(Boolean).join("\u00a0· ");
  const Card = href ? Link : "button";

  if (feedLayout) {
    const previewLimit = 220;
    const hasMore = stripWritingMarkup(article.content || "").replace(/\s+/g, " ").trim().length > previewLimit;
    const person = article.writer?.href || article.writer?.state ? article.writer : null;
    const byline = (
      <>
        <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-semibold text-brand-strong">{initials(writer)}</span>
        <span className="min-w-0 flex-1 text-xs text-muted">
          <span className="block truncate text-sm font-semibold text-ink">{writer}</span>
          {about}{about && article.publishedAt && "\u00a0\u00b7 "}{article.publishedAt && <AppDate value={article.publishedAt} />}
        </span>
      </>
    );
    return (
      <article className="card overflow-hidden transition-colors hover:border-brand-line">
      {article.sharedBy && <p className="border-b border-line px-4 py-2 text-sm text-muted sm:px-5"><strong className="text-ink">{article.sharedBy}</strong> shared this</p>}
      {person && (
        <div className="flex items-center gap-2 px-4 pt-4 sm:px-5 sm:pt-5">
          {person.href ? <Link href={person.href} className="flex min-w-0 flex-1 items-center gap-3 no-underline">{byline}</Link> : <span className="flex min-w-0 flex-1 items-center gap-3">{byline}</span>}
          {person.state && <FollowButton person={person.id} name={writer} start={person.state} plain onDone={onFollow} />}
        </div>
      )}
      <Card
        {...(href ? { href } : { type: "button", onClick: () => onOpen(article) })}
        className="block w-full text-left text-ink no-underline"
      >
        {!person && <span className="flex items-center gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
          {byline}
          {badge && <span className="badge badge-warning shrink-0">{badge}</span>}
        </span>}
        <div className="px-4 py-4 sm:px-5">
          <span className="block text-base font-semibold leading-snug">{article.title || "Student writing"}</span>
          <WritingPreview content={article.content} maxLength={previewLimit} preserveFormatting={false} className="mt-2 break-words text-sm leading-6 text-muted" />
          {hasMore && <span className="mt-1 inline-block text-sm font-semibold text-brand-strong">Read more</span>}
          {article.topic && <span className="mt-3 block text-sm font-semibold text-ink [overflow-wrap:anywhere]">Research: {article.topic.title}</span>}
          {article.tags?.length > 0 && <span className="mt-3 block truncate text-xs text-brand-strong">{hashtagLine(article.tags)}</span>}
        </div>
        <WritingCover coverImage={article.coverImage} title={article.title} className="w-full !rounded-none" imageClassName="max-h-[34rem] w-full object-contain bg-surface-2" />
      </Card>
      {below}
      </article>
    );
  }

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
        {badge && <span className="badge badge-warning shrink-0">{badge}</span>}
      </span>
      <span className="mt-3 flex items-start gap-3">
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 font-semibold leading-snug">{article.title || "Student writing"}</span>
          <WritingPreview content={article.content} maxLength={220} preserveFormatting={false} className="mt-1 line-clamp-3 text-sm leading-6 text-muted" />
        </span>
        <WritingCover coverImage={article.coverImage} title={article.title} className="h-20 w-20 shrink-0 sm:h-24 sm:w-36" />
      </span>
      {article.topic && <span className="mt-2 block text-sm font-semibold text-ink [overflow-wrap:anywhere]">Research: {article.topic.title}</span>}
      {article.tags?.length > 0 && <span className="mt-2 block truncate text-xs text-muted">{hashtagLine(article.tags)}</span>}
    </Card>
  );
}
