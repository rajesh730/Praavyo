"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Plus, Search } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import TopicGiver from "@/components/khoj/TopicGiver";
import EmptyState from "@/components/shared/EmptyState";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import { sendJson } from "@/lib/client/sendJson";
import { RESEARCH_PATH } from "@/lib/khoj/topicRules";

const GROUPS = [["school", "From my school"], ["everyone", "For everyone"], ["students", "Started by students"]];

function TopicCard({ topic }) {
  return (
    <Link href={`${RESEARCH_PATH}/${topic.id}`} className="card flex flex-col overflow-hidden text-ink no-underline transition-colors hover:border-brand-line">
      {topic.cover.url && (
        // eslint-disable-next-line @next/next/no-img-element -- served by our own media route
        <img src={topic.cover.url} alt="" loading="lazy" className="aspect-video w-full object-cover" />
      )}
      <span className="flex flex-1 flex-col p-4">
        <TopicGiver topic={topic} />
        <span className="mt-3 block text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{topic.title}</span>
        {topic.question && <span className="mt-1 line-clamp-3 text-muted [overflow-wrap:anywhere]">{topic.question}</span>}
        <span className="mt-auto pt-3 text-sm text-muted">
          {topic.added ? `${topic.added} added` : "Be the first to add"}
          {!topic.open ? "\u00a0· Closed" : topic.lastDay && <>{"\u00a0· "}until <AppDate value={topic.lastDay} /></>}
        </span>
      </span>
    </Link>
  );
}

/** Research topics for a student: their school's first, then everyone's, then those students started. */
export default function ResearchHome() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    sendJson("GET", "/api/student/khoj/topics").then((reply) => setData(reply.data), (reason) => setError(reason.message));
  }, []);

  if (!data) return error ? <AlertBanner type="error" message={error} /> : <LoadingState title="Loading research" message="" />;
  const shown = GROUPS.filter(([key]) => data[key].length > 0);
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1>Research</h1>
          <p className="text-muted">Choose a topic, find out, and write what you found.</p>
        </div>
        <Link href="/student/writing/new?topic=new" className="btn btn-secondary"><Plus aria-hidden /> Start my own</Link>
      </div>
      {shown.length === 0 && <div className="card"><EmptyState icon={Search} title="No topics yet" description="You can start the first one." /></div>}
      {shown.map(([key, name]) => (
        <section key={key}>
          <h2 className="mb-2 text-lg">{name}</h2>
          <div className="grid gap-4 sm:grid-cols-2">{data[key].map((topic) => <TopicCard key={topic.id} topic={topic} />)}</div>
        </section>
      ))}
    </div>
  );
}
