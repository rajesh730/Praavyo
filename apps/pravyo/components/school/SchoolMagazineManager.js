"use client";

import { useCallback, useEffect, useState } from "react";
import { askConfirm, showMessage } from "@pravyo/ui/dialogs";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import AppDate from "@/components/common/AppDate";
import MagazineIssueDetail, { sentWriting } from "@/components/school/MagazineIssueDetail";
import MagazineIssueList, { askBefore } from "@/components/school/MagazineIssueList";
import ReportedComments from "@/components/social/ReportedComments";
import SchoolMagazineReviewManager from "@/components/school/SchoolMagazineReviewManager";
import TopicDesk from "@/components/khoj/TopicDesk";
import WritingEditForm from "@/components/school/WritingEditForm";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import WritingReader, { writerLine } from "@/components/writing/WritingReader";
import { readJson } from "@/lib/client/readJson";
import useWorkIndicators from "@/lib/client/useWorkIndicators";

const ISSUES = "/api/school/magazine-issues";

async function send(url, method = "GET", body) {
  const response = await fetch(url, {
    method,
    cache: "no-store",
    ...(body && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const reply = await readJson(response);
  if (!response.ok) throw new Error(reply.message || "That did not work. Please try again.");
  return reply;
}

const wordCount = (text) => String(text || "").split(/\s+/).filter(Boolean).length;
const tellFailure = (error) => showMessage({ title: "That did not work", message: error.message, tone: "warning" });

/** Student Publishing: every piece students posted, and the school's magazines. */
export default function SchoolMagazineManager() {
  const { getIndicator, markSurfaceSeen } = useWorkIndicators();
  // Remembered until the page is refreshed.
  const [rememberedTab, setActiveTab] = useRememberedState("magazine:tab", "wall");
  const activeTab = ["magazine", "research"].includes(rememberedTab) ? rememberedTab : "wall";
  const [activeGrade, setActiveGrade] = useRememberedState("magazine:grade", "ALL");
  const [openId, setOpenId] = useRememberedState("magazine:open", "");
  const [gradeOptions, setGradeOptions] = useState([]);
  const [postedCount, setPostedCount] = useState(0);
  const [issues, setIssues] = useState([]);
  const [writing, setWriting] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [reading, setReading] = useState(null);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [posted, waiting, placed, all] = await Promise.all([
        send("/api/school/magazine-submissions?status=POSTED&page=1&limit=1").catch(() => null),
        send("/api/school/magazine?view=approved"),
        send("/api/school/magazine?view=magazine"),
        send(ISSUES),
      ]);
      if (posted) setPostedCount(posted.pagination?.totalItems || 0);
      const byId = new Map([...(waiting.articles || []), ...(placed.articles || [])].map((article) => [article.id, article]));
      setWriting([...byId.values()]);
      setIssues(all.issues || []);
      setLoadError("");
    } catch (error) {
      setLoadError(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    send("/api/school/grade-structure")
      .then(({ grades = [] }) => setGradeOptions(grades.map((grade) => grade.name || grade._id || grade).filter(Boolean)))
      .catch(() => {});
  }, []);

  // Coming to the magazines shows what Free Writing has just changed.
  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [activeTab, load]);

  const chooseTab = (tab) => {
    setDone("");
    setActiveTab(tab);
    // The red dot goes until the next new post arrives.
    if (tab === "wall") void markSurfaceSeen("school.schoolWall");
  };

  const changeIssue = async (action, issue, more) => {
    const question = askBefore(action, issue);
    if (question && !(await askConfirm(question))) return false;
    setBusy(true);
    setDone("");
    try {
      const reply = action === "CREATE"
        ? await send(ISSUES, "POST")
        : action === "DELETE"
          ? await send(ISSUES, "DELETE", { issueId: issue.id })
          : await send(ISSUES, "PATCH", { action, issueId: issue.id, ...more });
      await load();
      if (action === "CREATE") setOpenId(reply.issue.id);
      if (action === "DELETE") setOpenId("");
      setDone(reply.message);
      return true;
    } catch (error) {
      await tellFailure(error);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const issue = issues.find(({ id }) => id === openId);
  const inside = issue ? writing.filter((article) => article.isMagazinePublished && article.magazineIssue?.id === issue.id) : [];

  const changeArticle = async (article, action) => {
    const deleting = action === "DELETE";
    if (deleting && !(await askConfirm({
      title: `Delete “${article.title}”?`,
      message: "It is removed from the magazine, the school wall, the global wall and the student's portfolio.",
      confirmLabel: "Delete",
    }))) return;
    setBusyId(article.id);
    setDone("");
    try {
      const url = `/api/school/magazine/${article.id}`;
      await (deleting ? send(url, "DELETE") : send(url, "PATCH", { action, magazineIssueId: issue.id }));
      await load();
    } catch (error) {
      await tellFailure(error);
    } finally {
      setBusyId("");
    }
  };

  const closeReader = () => { setReading(null); setEditing(false); };

  return (
    <div className="space-y-4 text-ink">
      <h1 className="font-semibold leading-tight">Student Publishing</h1>

      <div role="tablist" aria-label="Student publishing" className="tabs tabs-fill">
        {[["wall", "Free Writing", postedCount], ["magazine", "School Magazine", issues.length], ["research", "Research", 0]].map(([id, label, count]) => (
          <button key={id} type="button" role="tab" aria-selected={activeTab === id} onClick={() => chooseTab(id)} className="tab">
            {label}
            {count > 0 && <span className="font-medium text-muted">{count}</span>}
            {id === "wall" && activeTab !== id && getIndicator("school.magazine").count > 0 && <span role="img" aria-label="New" className="h-2 w-2 rounded-full bg-danger" />}
          </button>
        ))}
      </div>

      {activeTab === "research" ? <TopicDesk role="SCHOOL_ADMIN" /> : activeTab === "wall" ? (
        <>
          <ReportedComments />
          <SchoolMagazineReviewManager selectedGrade={activeGrade} onGradeChange={setActiveGrade} providedGradeOptions={gradeOptions} />
        </>
      ) : loading ? (
        <LoadingState title="Loading the magazines" />
      ) : loadError ? (
        <AlertBanner type="error" title="The magazines could not load" message={loadError} action={<button type="button" onClick={load} className="btn btn-secondary btn-sm">Try again</button>} />
      ) : (
        <>
          {done && <AlertBanner type="success" message={done} />}
          {issue ? (
            <MagazineIssueDetail
              issue={issue}
              inside={inside}
              sent={sentWriting(writing, issue)}
              busy={busy}
              busyId={busyId}
              onBack={() => { setDone(""); setOpenId(""); }}
              onDo={changeIssue}
              onRename={(title) => changeIssue("RENAME", issue, { title })}
              onRead={setReading}
              onAction={changeArticle}
            />
          ) : (
            <MagazineIssueList issues={issues} busy={busy} onCreate={() => changeIssue("CREATE")} onOpen={({ id }) => { setDone(""); setOpenId(id); }} onDo={changeIssue} />
          )}
        </>
      )}

      {reading && (
        <WritingReader
          writing={reading}
          about={writerLine(reading)}
          note={<p className="mb-4 text-sm text-muted"><AppDate value={reading.submittedAt || reading.updatedAt} />&nbsp;· {wordCount(reading.content)} words</p>}
          footer={<button type="button" onClick={() => setEditing(true)} className="btn btn-secondary">Edit</button>}
          onClose={closeReader}
          editor={editing && (
            <WritingEditForm
              article={reading}
              onCancel={() => setEditing(false)}
              onSaved={(saved) => {
                const merge = (item) => (item.id === reading.id ? { ...item, ...saved, id: item.id } : item);
                setWriting((current) => current.map(merge));
                setReading(merge);
                setEditing(false);
              }}
            />
          )}
        />
      )}
    </div>
  );
}
