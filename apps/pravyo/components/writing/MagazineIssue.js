"use client";

import Link from "next/link";
import { BookOpen } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import WritingCard from "@/components/writing/WritingCard";
import { WritingCover } from "@/components/writing/WritingMedia";

const writings = (count) => `${count} ${count === 1 ? "writing" : "writings"}`;

/** One magazine in a list: its cover, title and month; `issue.schoolName` in a list of many schools. A tap opens it. */
export function IssueCard({ issue, href, onOpen }) {
  const Card = href ? Link : "button";
  const cover = issue.coverArticle?.coverImage;
  return (
    <Card
      {...(href ? { href } : { type: "button", onClick: () => onOpen(issue.id) })}
      className="card flex w-full items-center gap-3 p-3 text-left text-ink no-underline transition-colors hover:border-brand-line hover:bg-surface-2"
    >
      {cover?.url
        ? <WritingCover coverImage={cover} title={issue.title} className="h-20 w-16 shrink-0" />
        : <span className="surface-brand flex h-20 w-16 shrink-0 items-center justify-center rounded-control text-white"><BookOpen aria-hidden /></span>}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 font-semibold leading-snug">{issue.title}</span>
        {issue.schoolName && <span className="mt-0.5 block text-sm text-muted">{issue.schoolName}</span>}
        <span className="mt-1 block text-xs text-muted">
          {issue.publishedAt ? <AppDate value={issue.publishedAt} /> : issue.monthLabel}&nbsp;· {writings(issue.articleCount)}
        </span>
      </span>
    </Card>
  );
}

/** One open magazine: its title, then each piece of writing once. */
export function IssueContents({ issue, articles, hrefFor, onOpen }) {
  return (
    <div className="space-y-4">
      <header>
        <h1>{issue.title}</h1>
        <p className="mt-0.5 text-sm text-muted">
          <AppDate value={issue.publishedAt || issue.weekStart} />&nbsp;· {writings(articles.length)}
        </p>
      </header>
      <div className="grid gap-3 md:grid-cols-2">
        {articles.map((article) => (
          <WritingCard key={article.id} article={article} href={hrefFor?.(article)} onOpen={onOpen} />
        ))}
      </div>
    </div>
  );
}
