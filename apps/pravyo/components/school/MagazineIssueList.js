"use client";

import { House, Lock, Newspaper, PenLine, Plus, Send, Trash2, Undo2 } from "lucide-react";
import { academicYearInCalendar } from "@pravyo/core/nepaliDate";
import ListTabs from "@pravyo/ui/listTabs";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import useShowMore from "@pravyo/ui/showMore";
import AppDate from "@/components/common/AppDate";
import EmptyState from "@/components/shared/EmptyState";
import ListSearch from "@/components/shared/ListSearch";
import useCalendarPreference from "@/lib/client/useCalendarPreference";

export const isPublished = (issue) => issue.status === "PUBLISHED";

/** The school year a magazine was made in; a session starts in Baisakh (April). */
function yearOf(issue) {
  const date = new Date(issue.weekStart || issue.publishedAt || Date.now());
  return String(date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1);
}

/** What can be done with a magazine besides opening it. */
export function issueOptions(issue, onDo) {
  const option = (action, label, icon, more) => ({ label, icon, onSelect: () => onDo(action, issue), ...more });
  const out = isPublished(issue);
  return [
    !out && issue.articleCount > 0 && option("PUBLISH", "Publish to students", Send),
    !out && (issue.acceptingSubmissions ? option("CLOSE_WRITING", "Stop taking writing", Lock) : option("OPEN_WRITING", "Let students send writing", PenLine)),
    out && (issue.showOnHome ? option("HIDE_HOME", "Take off the home page", House) : option("SHOW_HOME", "Show on the home page", House)),
    out && option("UNPUBLISH", "Unpublish", Undo2),
    option("DELETE", "Delete", Trash2, { danger: true }),
  ].filter(Boolean);
}

/** The question before an action that tells the whole school or takes something away; null when there is none. */
export function askBefore(action, issue) {
  if (action === "CREATE") {
    return { title: "Start a new magazine?", message: "Students, teachers and parents get a notice that it is coming.", confirmLabel: "Start it", tone: "info" };
  }
  if (action === "OPEN_WRITING" && !issue.writingOpenedAt) {
    return { title: "Let students send writing?", message: `The whole school gets a notice that writing for ${issue.title} is open.`, confirmLabel: "Open writing", tone: "info" };
  }
  if (action === "PUBLISH") {
    const told = issue.announced ? "" : " They get a notice.";
    return { title: `Publish ${issue.title}?`, message: `Students, teachers and parents can read it, and it shows on the home page.${told}`, confirmLabel: "Publish", tone: "info" };
  }
  if (action === "UNPUBLISH") {
    return { title: `Unpublish ${issue.title}?`, message: "Nobody outside the school office sees it any more. Its writing is kept, so you can change it and publish again.", confirmLabel: "Unpublish", tone: "warning" };
  }
  if (action === "DELETE") {
    return { title: `Delete ${issue.title}?`, message: "The student writing in it is not deleted.", confirmLabel: "Delete" };
  }
  return null;
}

export function IssueState({ issue }) {
  const [label, tone] = isPublished(issue) ? ["Published", "badge-success"] : issue.acceptingSubmissions ? ["Writing open", "badge-brand"] : ["Writing closed", "badge-neutral"];
  return <span className={`badge ${tone}`}>{label}</span>;
}

/** Its day, how much is in it, and whether visitors see it. */
export function IssueFacts({ issue }) {
  const pieces = issue.articleCount || 0;
  return (
    <>
      <AppDate value={issue.publishedAt || issue.weekStart} />
      {pieces > 0 && `\u00a0· ${pieces} ${pieces === 1 ? "piece" : "pieces"}`}
      {isPublished(issue) && issue.showOnHome && "\u00a0· On the home page"}
    </>
  );
}

/** Every magazine of the school, one row each. */
export default function MagazineIssueList({ issues, busy = false, onCreate, onOpen, onDo }) {
  const { calendar } = useCalendarPreference();
  const [view, setView] = useRememberedState("magazine:issue-view", "open");
  const [year, setYear] = useRememberedState("magazine:issue-year", "");
  const years = [...new Set(issues.map(yearOf))].sort((a, b) => b - a);
  // A remembered choice that no longer has a magazine is left out.
  const activeYear = years.includes(year) ? year : "";
  const inYear = issues.filter((issue) => !activeYear || yearOf(issue) === activeYear);
  const kinds = { open: inYear.filter((issue) => !isPublished(issue)), published: inYear.filter(isPublished) };
  const active = kinds[view]?.length ? view : kinds.open.length ? "open" : "published";
  const [shown, more] = useShowMore(kinds[active]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 sm:justify-between">
        <button type="button" onClick={onCreate} disabled={busy} className="btn btn-primary max-sm:w-full"><Plus aria-hidden /> New magazine</button>
        <ListSearch onClear={() => setYear("")} selects={[{ name: "All years", value: activeYear, onChange: setYear, options: years.map((start) => [start, academicYearInCalendar(start, calendar)]) }]} />
      </div>
      <ListTabs label="Magazines" active={active} onChange={setView} tabs={[
        { key: "open", label: "Being made", count: kinds.open.length },
        { key: "published", label: "Published", count: kinds.published.length },
      ]} />
      {shown.length === 0 ? (
        <div className="card"><EmptyState icon={Newspaper} title="No magazine yet" description="Start one, let students send writing, then publish it." /></div>
      ) : (
        <ul className="list m-0 list-none p-0">
          {shown.map((issue) => (
            <li key={issue.id} className="list-row">
              <button type="button" onClick={() => onOpen(issue)} className="min-w-0 flex-1 text-left">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1 font-semibold text-ink">{issue.title} <IssueState issue={issue} /></span>
                <span className="mt-0.5 block text-sm text-muted"><IssueFacts issue={issue} /></span>
              </button>
              <OptionsMenu label={`What to do with ${issue.title}`} title={issue.title} disabled={busy} options={issueOptions(issue, onDo)} />
            </li>
          ))}
        </ul>
      )}
      {more}
    </div>
  );
}
