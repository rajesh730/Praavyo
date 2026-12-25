"use client";

import { useState } from "react";
import { ArrowLeft, BookX, SquarePen, Trash2 } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import useShowMore from "@pravyo/ui/showMore";
import { isPublished, IssueFacts, issueOptions, IssueState } from "@/components/school/MagazineIssueList";
import { writerLine } from "@/components/writing/WritingReader";

/** Older writing that names no magazine is offered for two months. */
function isRecent(article, now) {
  const from = new Date(now);
  from.setMonth(from.getMonth() - 2);
  return new Date(article.submittedAt || article.createdAt || article.updatedAt || 0) >= from;
}

/** Writing students sent that can go into this magazine. */
export function sentWriting(articles, issue, now = new Date()) {
  return articles.filter((article) =>
    article.submissionSource === "MAGAZINE" && !article.isMagazinePublished && !article.magazineIssue
    && (article.requestedIssue ? article.requestedIssue === issue.id : isRecent(article, now)));
}

/** The next step of a magazine, if there is one now. */
function nextStep(issue, pieces) {
  if (isPublished(issue)) return ["UNPUBLISH", "Unpublish", "btn-secondary"];
  if (pieces > 0) return ["PUBLISH", "Publish to students", "btn-primary"];
  return issue.acceptingSubmissions ? null : ["OPEN_WRITING", "Let students send writing", "btn-primary"];
}

/** Its name, changed on the spot. */
function MagazineName({ issue, busy, onRename }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(issue.title);
  if (!editing) {
    return (
      <h2 className="flex items-center gap-1 text-lg font-semibold text-ink">
        {issue.title}
        <button type="button" onClick={() => setEditing(true)} aria-label="Change the name" className="btn-icon btn-ghost"><SquarePen aria-hidden /></button>
      </h2>
    );
  }
  const save = async (event) => {
    event.preventDefault();
    if (await onRename(title)) setEditing(false);
  };
  return (
    <form onSubmit={save} className="flex flex-wrap items-center gap-2">
      <input value={title} onChange={(event) => setTitle(event.target.value)} aria-label="Name of the magazine" maxLength={120} autoFocus required className="input min-w-0 flex-1 basis-48" />
      <button type="submit" disabled={busy || !title.trim()} className="btn btn-primary">Save</button>
      <button type="button" onClick={() => { setTitle(issue.title); setEditing(false); }} className="btn btn-ghost">Cancel</button>
    </form>
  );
}

function Pieces({ title, hint, articles, busyId, onRead, canAdd = false, onAction }) {
  const [shown, more] = useShowMore(articles);
  if (articles.length === 0) return null;
  return (
    <section>
      <h3 className="mb-2 font-semibold text-ink">{title} <span className="font-medium text-muted">{articles.length}</span></h3>
      {hint && <p className="mb-2 text-sm text-muted">{hint}</p>}
      <ul className="list m-0 list-none p-0">
        {shown.map((article) => (
          <li key={article.id} className="list-row">
            <button type="button" onClick={() => onRead(article)} className="min-w-0 flex-1 text-left">
              <span className="block break-words font-semibold text-ink">{article.title}</span>
              <span className="block text-sm text-muted">{writerLine(article)}</span>
            </button>
            {canAdd && (
              <button type="button" disabled={busyId === article.id} onClick={() => onAction(article, "PUBLISH_MAGAZINE")} className="btn btn-secondary btn-sm">{busyId === article.id ? "Adding…" : "Add"}</button>
            )}
            <OptionsMenu label={`What to do with ${article.title}`} title={article.title} disabled={busyId === article.id} options={[
              !canAdd && { label: "Take out of the magazine", icon: BookX, onSelect: () => onAction(article, "UNPUBLISH_MAGAZINE") },
              { label: "Delete the writing", icon: Trash2, onSelect: () => onAction(article, "DELETE"), danger: true },
            ].filter(Boolean)} />
          </li>
        ))}
      </ul>
      {more}
    </section>
  );
}

/** Why there is nothing to show yet. */
function whyEmpty(issue) {
  if (isPublished(issue)) return "Nothing is in it.";
  return issue.acceptingSubmissions ? "Nothing sent yet. Students choose this magazine when they write." : "Students cannot send writing to it yet.";
}

/** One magazine: its next step, what is in it, and what students sent for it. */
export default function MagazineIssueDetail({ issue, inside, sent, busy = false, busyId = "", onBack, onDo, onRename, onRead, onAction }) {
  const out = isPublished(issue);
  const step = nextStep(issue, inside.length);
  const rest = issueOptions(issue, onDo).filter(({ label }) => label !== step?.[1] && label !== "Publish to students");
  const toAdd = out ? [] : sent;
  const row = { busyId, onRead, onAction };
  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-brand-strong"><ArrowLeft aria-hidden className="h-4 w-4" /> All magazines</button>
      <section className="card flex flex-wrap items-center gap-3 p-4">
        <div className="min-w-0 flex-1 basis-56">
          <MagazineName key={issue.title} issue={issue} busy={busy} onRename={onRename} />
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted"><IssueState issue={issue} /> <span><IssueFacts issue={{ ...issue, articleCount: 0 }} /></span></p>
        </div>
        <div className="flex items-center gap-2 max-sm:w-full">
          {step && <button type="button" onClick={() => onDo(step[0], issue)} disabled={busy} className={`btn ${step[2]} max-sm:flex-1`}>{step[1]}</button>}
          <span className="ml-auto"><OptionsMenu label={`What to do with ${issue.title}`} title={issue.title} disabled={busy} options={rest} /></span>
        </div>
        {out && <p className="w-full text-sm text-muted">Unpublish it to add writing.</p>}
      </section>
      <Pieces title="In this magazine" articles={inside} {...row} />
      <Pieces title="Sent by students" articles={toAdd} canAdd hint={inside.length === 0 && "Add the ones you want, then publish it."} {...row} />
      {inside.length + toAdd.length === 0 && <p className="card px-4 py-4 text-sm text-muted">{whyEmpty(issue)}</p>}
    </div>
  );
}
