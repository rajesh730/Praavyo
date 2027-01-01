"use client";

import { useCallback, useEffect, useState } from "react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import { bsAcademicYearLabel } from "@pravyo/core/nepaliDate";
import { BookOpen as FaBookOpen } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import EmptyState from "@/components/shared/EmptyState";
import ListSearch from "@/components/shared/ListSearch";
import PaginationControls from "@/components/shared/PaginationControls";
import WritingReader, { writerLine } from "@/components/writing/WritingReader";
import PublishingTable from "@/components/school/PublishingTable";
import Modal from "@/components/shared/Modal";
import { ReadersChoice, WritingChanges, WritingComments } from "@/components/writing/WritingReview";
import { sendJson } from "@/lib/client/sendJson";
import { MAX_COMMENT, readersNow } from "@/lib/writing/readers";
import WritingEditForm from "@/components/school/WritingEditForm";

const STATES = [["TO_READ", "To read"], ["BACK", "With the student"], ["SHARED", "Shared"]];
const EMPTY = { TO_READ: "Nothing to read", BACK: "Nothing is with a student", SHARED: "Nothing shared yet" };

// Fewer than this are found faster by looking than by searching.
const FEW = 5;

// The school uses the defaults. A class teacher's Publishing Desk passes the
// /api/teacher/publishing endpoints, their class grades and trackUnread=false
// (the unread dots are the school's own; a teacher never clears them).
export default function SchoolMagazineReviewManager({
  selectedGrade,
  onGradeChange,
  providedGradeOptions = [],
  listEndpoint = "/api/school/magazine-submissions",
  articleEndpoint = "/api/school/magazine",
  trackUnread = true,
}) {
  // Remembered until the page is refreshed.
  const [activeGrade, setActiveGrade] = useRememberedState("magazine-review:grade", "ALL");
  const [gradeOptions, setGradeOptions] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [editingSubmission, setEditingSubmission] = useState(false);
  const [asking, setAsking] = useState("");
  const [state, setState] = useRememberedState("magazine-review:state", "TO_READ");
  const [search, setSearch] = useRememberedState("magazine-review:search", "");
  const [year, setYear] = useRememberedState("magazine-review:year", "");
  const [years, setYears] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    totalItems: 0,
    limit: 20,
  });
  const effectiveGrade = selectedGrade || activeGrade;
  const effectiveGradeOptions =
    providedGradeOptions.length > 0 ? providedGradeOptions : gradeOptions;

  const loadSubmissions = useCallback(
    async (page = 1) => {
      try {
        setLoading(true);
        setError("");
        const params = new URLSearchParams({
          status: "DESK",
          state,
          page: String(page),
          limit: "12",
        });
        if (search.trim()) params.append("search", search.trim());
        if (effectiveGrade !== "ALL") params.append("grade", effectiveGrade);
        if (year) params.append("year", year);
        const res = await fetch(`${listEndpoint}?${params}`, {
          cache: "no-store",
        });
        const payload = await res.json().catch(() => ({}));

        if (!res.ok) {
          throw new Error(payload.message || "Failed to load submissions");
        }

        setSubmissions(Array.isArray(payload.submissions) ? payload.submissions : []);
        if (Array.isArray(payload.years)) setYears(payload.years);
        if (payload.pagination) {
          setPagination(payload.pagination);
        }
      } catch (loadError) {
        setError(loadError.message || "Failed to load submissions");
      } finally {
        setLoading(false);
      }
    },
    [effectiveGrade, listEndpoint, search, state, year]
  );

  useEffect(() => {
    // When the parent already supplies grade options, don't refetch them here —
    // that's a wasted request and the result would be ignored anyway.
    if (providedGradeOptions.length > 0) return;

    async function loadGrades() {
      try {
        const res = await fetch("/api/school/grade-structure", {
          cache: "no-store",
        });
        const payload = await res.json().catch(() => ({}));
        const grades = Array.isArray(payload.grades)
          ? payload.grades.map((grade) => grade.name || grade._id || grade)
          : [];
        setGradeOptions(grades.filter(Boolean));
      } catch {
        setGradeOptions([]);
      }
    }

    void loadGrades();
  }, [providedGradeOptions.length]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadSubmissions(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [effectiveGrade, loadSubmissions]);

  const updateGrade = (grade) => {
    if (onGradeChange) {
      onGradeChange(grade);
      return;
    }
    setActiveGrade(grade);
  };

  const openSubmission = (submission) => {
    setSelectedSubmission(submission);
    setEditingSubmission(false);
    setSuccess("");
    setError("");

    // Opening a post marks that specific post read → its unread dot clears.
    if (trackUnread && submission?.isUnread) {
      setSubmissions((current) =>
        current.map((item) =>
          item.id === submission.id ? { ...item, isUnread: false } : item
        )
      );
      fetch(`${articleEndpoint}/${submission.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "MARK_READ" }),
      }).catch(() => {});
    }
  };

  // The list is read again: a piece that was decided belongs to another tab.
  const review = async (submission, body) => {
    try {
      setBusyId(submission.id);
      setError("");
      setSuccess("");
      const payload = await sendJson("PATCH", `${articleEndpoint}/${submission.id}`, { sentAt: submission.submittedAt, ...body });
      setSuccess(payload.message);
      setSelectedSubmission(null);
      setAsking("");
      await loadSubmissions(pagination.page || 1);
    } catch (reviewError) {
      setError(reviewError.message);
    } finally {
      setBusyId("");
    }
  };

  const searching = Boolean(search || year || effectiveGrade !== "ALL");
  const clear = () => { setSearch(""); setYear(""); updateGrade("ALL"); };

  return (
    <div className="space-y-4">
      <h2 className="sr-only">Free Writing</h2>

      {error && !selectedSubmission && <AlertBanner type="error" message={error} />}
      {success && <AlertBanner type="success" message={success} />}

      <div className="tabs" role="tablist" aria-label="Student writing">
        {STATES.map(([id, name]) => <button key={id} type="button" role="tab" aria-selected={state === id} onClick={() => setState(id)} className="tab">{name}</button>)}
      </div>

      {(searching || (pagination.totalItems || pagination.totalSubmissions || 0) > FEW) && (
        <ListSearch
          label="Search writing or student"
          search={search}
          onSearch={setSearch}
          onClear={clear}
          selects={[
            { name: "All grades", value: effectiveGrade === "ALL" ? "" : effectiveGrade, onChange: (next) => updateGrade(next || "ALL"), options: effectiveGradeOptions.map((grade) => [grade, grade]) },
            { name: "All years", value: year, onChange: setYear, options: years.map((start) => [String(start), `${bsAcademicYearLabel(start)} BS`]) },
          ]}
        />
      )}

      {loading ? (
        <LoadingState
          title="Loading student writing"
          message="One moment."
        />
      ) : submissions.length === 0 ? (
        <EmptyState
          icon={FaBookOpen}
          title={searching ? "No writing matches" : EMPTY[state]}
        />
      ) : (
        <div className="space-y-3">
          <PublishingTable
            rows={submissions}
            isNew={(submission) => state === "TO_READ" && Boolean(submission.isUnread)}
            onOpen={openSubmission}
            statusHeader={{ TO_READ: "The student asks for", BACK: "Sent back" }[state] || "Who can read it"}
            renderStatus={(submission) => <ReadersBadge submission={submission} state={state} />}
          />

          <PaginationControls
            currentPage={pagination.page || pagination.currentPage || 1}
            totalPages={pagination.totalPages || 1}
            onPageChange={(page) => loadSubmissions(page)}
            totalItems={pagination.totalItems}
            start={pagination.start}
            end={pagination.end}
          />
        </div>
      )}

      {selectedSubmission && (
        <WritingReader
          writing={selectedSubmission}
          about={<>{writerLine(selectedSubmission)}{selectedSubmission.topic && <span className="block">Research: {selectedSubmission.topic.title}</span>}</>}
          onClose={() => { setSelectedSubmission(null); setEditingSubmission(false); }}
          editor={editingSubmission && (
            <WritingEditForm
              article={selectedSubmission}
              endpoint={articleEndpoint}
              onCancel={() => setEditingSubmission(false)}
              onSaved={(saved, message) => {
                const merge = (item) => (item.id === selectedSubmission.id ? { ...item, ...saved, id: item.id } : item);
                setSubmissions((current) => current.map(merge));
                setSelectedSubmission((current) => (current ? merge(current) : current));
                setEditingSubmission(false);
                setSuccess(message || "Changes saved");
              }}
            />
          )}
          note={(
            <div className="mb-4 space-y-3">
              {error && <AlertBanner type="error" message={error} />}
              <WritingComments comments={selectedSubmission.comments} />
              {selectedSubmission.before && <WritingChanges before={selectedSubmission.before} after={selectedSubmission} label="See what the student changed" />}
            </div>
          )}
          footer={selectedSubmission.state === "BACK" ? <span className="mr-auto font-normal text-muted">The student is changing it.</span> : (
            <>
              <button type="button" onClick={() => setEditingSubmission(true)} className="btn btn-secondary">Edit the text</button>
              {selectedSubmission.state === "SHARED" && <button type="button" disabled={Boolean(busyId)} onClick={() => review(selectedSubmission, { action: "HIDE" })} className="btn btn-secondary">Hide</button>}
              <button type="button" onClick={() => setAsking("BACK")} className="btn btn-secondary">Send back</button>
              <button type="button" onClick={() => setAsking("PUBLISH")} className="btn btn-primary">{selectedSubmission.state === "SHARED" ? "Change who can read" : "Publish"}</button>
            </>
          )}
        />
      )}
      {selectedSubmission && asking && (
        <ReviewQuestion key={`${selectedSubmission.id}-${asking}`} kind={asking} submission={selectedSubmission} busy={Boolean(busyId)} error={error}
          onClose={() => { setAsking(""); setError(""); }} onDecide={(body) => review(selectedSubmission, body)} />
      )}
    </div>
  );
}

/** "Everyone", "My school": what the student asked for, or who can read it now. */
function ReadersBadge({ submission, state }) {
  if (state === "BACK") return <AppDate value={submission.reviewedAt} />;
  const readers = state === "TO_READ" ? submission.wantedReaders : readersNow(submission);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="badge badge-brand">{readers === "EVERYONE" ? "Everyone" : "Our school"}</span>
      {state === "TO_READ" && submission.before && <span className="badge badge-warning">Changed</span>}
    </span>
  );
}

/** What to change, or who can read it. The same piece either way. */
function ReviewQuestion({ kind, submission, busy, error, onClose, onDecide }) {
  const onlySchool = submission.wantedReaders === "SCHOOL";
  const [comment, setComment] = useState("");
  const [readers, setReaders] = useState(submission.wantedReaders === "EVERYONE" && submission.state === "TO_READ" ? "EVERYONE" : submission.isPublished ? "EVERYONE" : "SCHOOL");
  const back = kind === "BACK";
  const name = submission.authorStudent?.name || "The student";
  return (
    <Modal title={back ? `What should ${name} change?` : "Who can read it?"} size="sm" keepOpen={Boolean(comment)} onClose={onClose}
      footer={(
        <button type="button" disabled={busy || (back && !comment.trim())} className="btn btn-primary w-full"
          onClick={() => onDecide(back ? { action: "SEND_BACK", comment } : { action: "PUBLISH_FOR", readers, comment })}>
          {busy ? "Saving…" : back ? "Send back" : "Publish"}
        </button>
      )}>
      <div className="space-y-4">
        {error && <AlertBanner type="error" message={error} />}
        {!back && (
          <ReadersChoice name="publish-for" legend={onlySchool ? `${name} asked for your school only.` : submission.wantedReaders === "EVERYONE" ? `${name} asked for everyone.` : "Choose the readers"} value={readers} onChange={setReaders}
            options={[{ id: "SCHOOL", title: "Our school", about: "Students and teachers of our school." }, ...(onlySchool ? [] : [{ id: "EVERYONE" }])]} />
        )}
        <label className="block">
          <span className="label">{back ? "Comment" : "Comment for the student, if you like"}</span>
          <textarea className="input" rows={back ? 5 : 2} maxLength={MAX_COMMENT} value={comment} onChange={(event) => setComment(event.target.value)} />
        </label>
      </div>
    </Modal>
  );
}
