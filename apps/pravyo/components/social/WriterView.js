"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronRight, EyeOff, Feather, Flag } from "lucide-react";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import useWritingSocial from "@/lib/client/useWritingSocial";
import { CommentRow, ReportSheet } from "./Comments";

/** What the writer alone sees about one of their pieces: how many liked and read it, and the comments that wait for a yes. */
export function WriterBoard({ social, busy, act, onReport }) {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="break-words">{social.title}</h1>
      <div>
        <dl className="stat-strip m-0 sm:grid-cols-3">
          {[[social.likes, "Likes"], [social.comments.length, "Comments"], [social.readers, "Readers"]].map(([count, name]) => (
            <div key={name} className="card flex flex-col-reverse p-3">
              <dt className="text-sm text-muted">{name}</dt>
              <dd className="m-0 text-xl font-semibold text-ink">{count}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-sm text-muted">Only you see how many read it.</p>
      </div>
      {social.waiting.length > 0 && (
        <section className="card p-4">
          <h2 className="mb-3">Waiting for your yes</h2>
          <ul className="m-0 list-none space-y-4 p-0">
            {social.waiting.map((comment) => (
              <CommentRow key={comment.id} comment={comment} options={[{ label: "Report", icon: Flag, danger: true, onSelect: () => onReport(comment.id) }]}>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => act({ action: "ALLOW", commentId: comment.id })} className="btn btn-primary btn-sm">Show it</button>
                  <button type="button" disabled={busy} onClick={() => act({ action: "REFUSE", commentId: comment.id })} className="btn btn-secondary btn-sm">Do not show</button>
                </div>
              </CommentRow>
            ))}
          </ul>
        </section>
      )}
      {social.comments.length > 0 && (
        <section className="card p-4">
          <h2 className="mb-3">Comments</h2>
          <ul className="m-0 list-none space-y-3 p-0">
            {social.comments.map((comment) => (
              <CommentRow
                key={comment.id}
                comment={comment}
                options={[
                  { label: "Do not show it", icon: EyeOff, onSelect: () => act({ action: "REFUSE", commentId: comment.id }) },
                  { label: "Report", icon: Flag, danger: true, onSelect: () => onReport(comment.id) },
                ]}
              />
            ))}
          </ul>
        </section>
      )}
      <label className="card flex min-h-14 items-center gap-3 p-4">
        <strong className="flex-1 text-ink">Readers can comment</strong>
        <input type="checkbox" checked={!social.commentsOff} disabled={busy} onChange={() => act({ action: social.commentsOff ? "COMMENTS_ON" : "COMMENTS_OFF" })} />
      </label>
      <div className="list">
        <Link href={`/student/school-wall/${social.id}`} className="list-row"><Feather aria-hidden /><span className="flex-1">Read my writing</span><ChevronRight aria-hidden /></Link>
      </div>
    </div>
  );
}

export default function WriterView({ id }) {
  const { social, error, busy, act } = useWritingSocial(id);
  const [reporting, setReporting] = useState("");
  if (error && !social) return <AlertBanner type="error" title="Could not load" message={error} />;
  if (!social) return <LoadingState title="Loading likes and comments" />;
  if (!social.writer) return <AlertBanner type="info" title="Only the writer can see this page" />;
  return (
    <div className="space-y-4">
      <Link href="/student/writing" className="hidden items-center gap-1.5 text-sm font-semibold text-brand-strong lg:inline-flex"><ArrowLeft aria-hidden size={16} /> My Writing</Link>
      <WriterBoard social={social} busy={busy} act={act} onReport={setReporting} />
      {reporting && <ReportSheet busy={busy} onClose={() => setReporting("")} onSend={async (reason) => { if (await act({ action: "REPORT", commentId: reporting, reason })) setReporting(""); }} />}
    </div>
  );
}
