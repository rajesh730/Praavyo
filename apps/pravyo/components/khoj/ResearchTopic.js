"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, ExternalLink, Feather, PenLine } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import TopicGiver from "@/components/khoj/TopicGiver";
import EmptyState from "@/components/shared/EmptyState";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import WritingCard from "@/components/writing/WritingCard";
import { sendJson } from "@/lib/client/sendJson";
import { RESEARCH_PATH } from "@/lib/khoj/topicRules";

/** One topic in depth, and what students found. */
export default function ResearchTopic({ id }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    sendJson("GET", `/api/student/khoj/topics/${id}`).then((reply) => setData(reply.data), (reason) => setError(reason.message));
  }, [id]);

  if (!data) return error ? <AlertBanner type="error" message={error} /> : <LoadingState title="Opening the topic" message="" />;
  const { topic, mine, research } = data;
  const started = topic.giver === "STUDENT";
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link href={RESEARCH_PATH} className="hidden items-center gap-1.5 text-sm font-semibold text-brand-strong lg:inline-flex"><ArrowLeft aria-hidden size={16} /> Research</Link>
      <article className="card overflow-hidden">
        {topic.cover.url && !started && (
          <figure className="m-0">
            {/* eslint-disable-next-line @next/next/no-img-element -- served by our own media route */}
            <img src={topic.cover.url} alt="" className="max-h-96 w-full object-cover" />
            {topic.cover.credit && <figcaption className="px-4 pt-2 text-xs text-muted">Photo: {topic.cover.credit}</figcaption>}
          </figure>
        )}
        <div className="space-y-4 p-4 sm:p-6">
          <TopicGiver topic={topic} />
          <div>
            <h1 className="leading-tight [overflow-wrap:anywhere]">{topic.title}</h1>
            {!started && <p className="mt-2 border-l-4 border-marigold pl-3 text-lg font-semibold text-ink [overflow-wrap:anywhere]">{topic.question}</p>}
          </div>
          {topic.about && <p className="whitespace-pre-line leading-7 text-ink [overflow-wrap:anywhere]">{topic.about}</p>}
          {topic.findOut.length > 0 && (
            <section>
              <h2 className="text-base">You can find out</h2>
              <ul className="mb-0 mt-1 list-disc space-y-1 pl-5 text-ink">{topic.findOut.map((line) => <li key={line} className="[overflow-wrap:anywhere]">{line}</li>)}</ul>
            </section>
          )}
          {topic.links.length > 0 && (
            <section>
              <h2 className="text-base">Read more</h2>
              <ul className="m-0 mt-1 list-none p-0">
                {topic.links.map(({ name, url }) => (
                  <li key={url}><a href={url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-brand-strong [overflow-wrap:anywhere]">{name} <ExternalLink aria-label="opens another website" size={14} className="shrink-0" /></a></li>
                ))}
              </ul>
            </section>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {mine
              ? <Link href={["DRAFT", "REJECTED"].includes(mine.status) ? `/student/writing/${mine.id}` : "/student/writing"} className="btn btn-primary"><PenLine aria-hidden /> Open my research</Link>
              : topic.open && <Link href={`/student/writing/new?topic=${topic.id}`} className="btn btn-primary"><PenLine aria-hidden /> Add my research</Link>}
            {!topic.open ? <span className="text-muted">This topic is closed.</span> : topic.lastDay && <span className="text-muted">Until <AppDate value={topic.lastDay} /></span>}
          </div>
        </div>
      </article>
      <section>
        <h2 className="mb-2 text-lg">What students found</h2>
        {research.length === 0
          ? <div className="card"><EmptyState icon={Feather} title="Nobody has added research yet" /></div>
          : <div className="grid gap-3">{research.map((article) => <WritingCard key={article.id} article={article} href={`/student/school-wall/${article.id}?topic=${topic.id}`} />)}</div>}
      </section>
    </div>
  );
}
