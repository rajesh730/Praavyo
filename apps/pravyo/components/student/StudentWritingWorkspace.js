"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect starts async writing data loading. */

import { readJson } from "@/lib/client/readJson";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ArrowLeft as FaArrowLeft, BookOpen as FaBookOpen, SquarePen as FaEdit, Eye as FaEye, Feather as FaFeatherAlt, FileText as FaFileAlt, Earth as FaGlobeAsia, Image as FaImage, Lock as FaLock, Send as FaPaperPlane, Plus as FaPlus, School as FaSchool, Tags as FaTags, Trash2 as FaTrash } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import AppDate from "@/components/common/AppDate";
import ImageUploadField from "@/components/media/ImageUploadField";
import AlertBanner from "@/components/ui/AlertBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import LoadingState from "@/components/ui/LoadingState";
import WritingContent, { stripWritingMarkup } from "@/components/writing/WritingContent";
import RichWritingEditor from "@/components/writing/RichWritingEditor";
import WritingReader from "@/components/writing/WritingReader";
import { ReadersChoice, WritingChanges, WritingComments } from "@/components/writing/WritingReview";
import { asksForEveryone, readersNow } from "@/lib/writing/readers";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";
import useWorkIndicators from "@/lib/client/useWorkIndicators";
import { askConfirm } from "@pravyo/ui/dialogs";
import OptionsMenu from "@pravyo/ui/optionsMenu";

const MAX_WRITING_CHARACTERS = 50000;

// One row of tabs on the student's own writing, what waits for them first.
const WRITING_TABS = [
  ["ALL", "All"],
  ["REJECTED", "My turn"],
  ["WAITING", "School is reading"],
  ["PUBLISHED", "Others can read"],
  ["DRAFT", "Only me"],
];
const TONE = { DRAFT: "badge-neutral", WAITING: "badge-warning", PUBLISHED: "badge-success", REJECTED: "badge-brand" };

// What the editor page just saved, shown once on the list it returns to.
let savedMessage = "";

function getLibraryBucket(writing) {
  if (writing.independent) return "FREE";
  if (writing.isMagazinePublished && writing.magazineIssue) return "MAGAZINE";
  if (
    writing.submissionSource === "FREE_WRITE" &&
    String(writing.status || "DRAFT").toUpperCase() === "DRAFT"
  ) {
    return "FREE";
  }
  return "SCHOOL";
}

/** Where a piece stands, in the words of the tabs. */
export function writingTab(writing) {
  const status = String(writing?.status || "DRAFT").toUpperCase();
  const shown = writing.showOnSchoolWall || writing.isPublished || writing.isMagazinePublished || writing.isGlobalWallPublished;
  if (writing.independent) return status === "APPROVED" ? "PUBLISHED" : "DRAFT";
  if (shown) return "PUBLISHED";
  if (status === "REJECTED") return "REJECTED";
  // From an earlier school and hidden: nobody is going to answer it.
  if (status === "DRAFT" || writing.isTransferredOut) return "DRAFT";
  return "WAITING";
}

function getWorkflowMessage(writing) {
  const bucket = getLibraryBucket(writing);
  const status = String(writing.status || "DRAFT").toUpperCase();

  if (writing.independent) return status === "APPROVED" ? "Everyone can read it in Student Voices." : "Only you can read it.";

  if (writing.isTransferredOut) {
    return `Written at ${writing.schoolName || "your previous school"}. It stays in your portfolio — you can edit, hide, or delete it anytime.`;
  }

  if (writing.isMagazinePublished && !writing.magazineIssue) {
    return "Selected writing with an old magazine placement. Make it private or withdraw from magazine to clean it up.";
  }

  if (bucket === "MAGAZINE") {
    return "Published in your school magazine and visible to students from your school.";
  }

  if (status === "DRAFT") return "Only you can read it.";
  if (status === "REJECTED") return "Change it, then send the same piece back.";
  if (asksForEveryone(writing)) return "Your school can read it. You asked to share it with everyone.";
  const readers = readersNow(writing);
  if (readers === "EVERYONE") return "Everyone can read it.";
  if (readers === "SCHOOL") return "Your school can read it.";
  if (writing.submissionSource === "MAGAZINE") return "Your school chooses what goes into the magazine.";
  return "Your school reads it first.";

}

function isLockedPublishedWriting(writing) {
  return Boolean(
    writing?.isMagazinePublished ||
      writing?.isPublished ||
      writing?.isGlobalWallPublished
  );
}

function canEditWriting(writing, direct = false) {
  // A piece from a school she has left is portfolio-owned — always editable.
  if (writing?.isTransferredOut) return true;
  if (direct) return !writing?.isMagazinePublished;
  return !isLockedPublishedWriting(writing);
}

function getDeleteMessage(writing) {
  if (!writing) return "";
  const publicSurfaces = [
    writing.isPublished ? "homepage" : "",
    writing.isMagazinePublished ? "school magazine" : "",
    writing.isGlobalWallPublished ? "global wall" : "",
    writing.showOnSchoolWall ? "school wall" : "",
  ].filter(Boolean);

  if (publicSurfaces.length === 0) {
    return `"${writing.title}" will be removed from your writing list.`;
  }

  return `"${writing.title}" will be removed from your writing list and hidden from ${publicSurfaces.join(", ")}.`;
}

function getWordCount(content = "") {
  return stripWritingMarkup(content).trim().split(/\s+/).filter(Boolean).length;
}

function getReadTime(content = "") {
  return Math.max(1, Math.ceil(getWordCount(content) / 180));
}

function buildEmptyForm() {
  return {
    id: "",
    title: "",
    content: "",
    // Where it goes when posted: the school wall or the school magazine.
    submissionSource: "FREE_WRITE",
    // Who the student wants as readers; "" until they choose.
    readers: "",
    answer: "",
    // The magazine (open for writing) it is written for.
    requestedIssue: "",
    status: "DRAFT",
    coverImage: null,
    tags: [],
  };
}

function StatusPill({ writing }) {
  const tab = writingTab(writing);
  const name = tab !== "PUBLISHED" || writing.isTransferredOut ? WRITING_TABS.find(([id]) => id === tab)[1]
    : writing.independent || readersNow(writing) === "EVERYONE" ? "Everyone can read" : "My school can read";
  return <span className={`badge ${TONE[tab]}`}>{name}</span>;
}

function WritingIcon({ className = "" }) {
  return (
    <span className={`flex items-center justify-center rounded-control bg-brand-soft text-brand-strong ${className}`}>
      <FaFeatherAlt aria-hidden size={28} />
    </span>
  );
}

// The cover is the thumbnail; a plain icon stands in for a piece without one.
function WritingArt({ writing, className = "" }) {
  const leadImage = writing.coverImage;
  if (!leadImage?.url) {
    return <WritingIcon className={className} />;
  }

  return (
    <figure
      className={`relative overflow-hidden rounded-control border border-line-strong bg-surface-2 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={leadImage.url}
        alt={leadImage.altText || writing.title || "Writing cover"}
        loading="lazy"
        className="h-full w-full object-cover"
      />
    </figure>
  );
}

function WritingEditor({
  form,
  setForm,
  editorMode,
  setEditorMode,
  saving,
  onSave,
  onCancel,
  portfolioOnly = false,
  independent = false,
  readsFirst = true,
  comments = [],
}) {
  const setContent = useCallback((content) => setForm((current) => ({ ...current, content })), [setForm]);
  const [showCoverImage, setShowCoverImage] = useState(Boolean(form.coverImage));
  const [showTags, setShowTags] = useState(Boolean(form.tags?.length));
  const tagsInputId = useId();
  const forMagazine = form.submissionSource === "MAGAZINE";
  const [openIssues, setOpenIssues] = useState(null);
  useEffect(() => {
    if (!forMagazine || portfolioOnly) return undefined;
    let live = true;
    fetch("/api/student/magazine-issues", { cache: "no-store" })
      .then((res) => (res.ok ? readJson(res) : { issues: [] }))
      .then((payload) => {
        if (!live) return;
        const issues = Array.isArray(payload.issues) ? payload.issues : [];
        setOpenIssues(issues);
        // Only one magazine open: choose it for them.
        if (issues.length === 1) {
          setForm((current) => (current.requestedIssue ? current : { ...current, requestedIssue: issues[0].id }));
        }
      })
      .catch(() => live && setOpenIssues([]));
    return () => {
      live = false;
    };
  }, [forMagazine, portfolioOnly, setForm]);
  const returned = form.status === "REJECTED";
  const readers = forMagazine ? "MAGAZINE" : form.readers || (independent ? "EVERYONE" : "SCHOOL");
  const setReaders = (next) => setForm((current) => ({ ...current, submissionSource: next === "MAGAZINE" ? "MAGAZINE" : "FREE_WRITE", readers: next === "MAGAZINE" ? "" : next }));
  const choices = [
    !returned && { id: "ONLY_ME" },
    !independent && { id: "SCHOOL" },
    { id: "EVERYONE" },
    !independent && { id: "MAGAZINE", title: "School magazine", about: "Your school chooses what goes in." },
  ].filter(Boolean);
  const asksSchool = !independent && readsFirst && ["SCHOOL", "EVERYONE"].includes(readers);
  const sendLabel = returned ? "Send back to school" : forMagazine ? "Send to the magazine" : asksSchool ? "Send to my school" : "Share";
  const chosenIssueOpen = Boolean(form.requestedIssue && openIssues?.some((issue) => issue.id === form.requestedIssue));

  return (
    <section className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line-strong px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          {["WRITE", "PREVIEW"].map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setEditorMode(mode)}
              className={`btn btn-ghost transition-colors ${
                editorMode === mode
                  ? "bg-brand-soft text-brand-strong"
                  : "text-muted hover:bg-surface"
              }`}
            >
              {mode === "WRITE" ? "Write" : "Preview"}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-xs text-muted">
          {!form.id && "Not saved yet"}
        </div>
      </div>

      <div className="p-4">
        <input
          type="text"
          placeholder="Title"
          aria-label="Title"
          value={form.title}
          onChange={(event) =>
            setForm((current) => ({ ...current, title: event.target.value }))
          }
          className="input transition-colors"
        />

      </div>

      {editorMode === "WRITE" ? (
        <div className="relative border-t border-line">
          {/* Select words, then B / I / Link — like Word (lib/writingMarkup.js). */}
          <RichWritingEditor
            value={form.content}
            onChange={setContent}
            placeholder="Start writing here"
            maxLength={MAX_WRITING_CHARACTERS}
            ariaLabel="Your writing"
          />
        </div>
      ) : (
        <article className="min-h-[340px] bg-surface px-5 py-5 text-base leading-8 text-ink">
          {form.coverImage?.url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={form.coverImage.url}
              alt={form.coverImage.altText || form.title || "Writing cover"}
              className="mb-5 max-h-80 w-full rounded-card object-cover"
            />
          ) : null}
          {form.content
            ? <WritingContent content={form.content} />
            : "Your preview will appear here as you write."}
        </article>
      )}

      {!portfolioOnly && (
        <div className="space-y-3 border-t border-line-strong bg-surface p-4">
          <ReadersChoice name="readers" options={choices} value={readers} onChange={setReaders} />
          {asksSchool && <p className="text-sm text-muted">Your school reads it first.</p>}
        {forMagazine && (
          <div>
            {openIssues === null ? (
              <p className="text-xs text-muted">Loading magazines…</p>
            ) : openIssues.length === 0 ? (
              <p className="rounded-control border border-warning-line bg-warning-soft px-3 py-2 text-sm text-warning">
                Your school has no magazine open for writing right now. Save it privately and send it when one opens.
              </p>
            ) : (
              <label className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                <span className="text-xs font-semibold text-muted">Which magazine?</span>
                <select
                  className="input sm:max-w-sm"
                  value={chosenIssueOpen ? form.requestedIssue : ""}
                  onChange={(event) => setForm((current) => ({ ...current, requestedIssue: event.target.value }))}
                >
                  <option value="">Choose a magazine…</option>
                  {openIssues.map((issue) => (
                    <option key={issue.id} value={issue.id}>{issue.title}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}
          {returned && comments.length > 0 && (
            <label className="block">
              <span className="label">Answer your school, if you like</span>
              <textarea className="input" rows={2} maxLength={1000} value={form.answer} onChange={(event) => setForm((current) => ({ ...current, answer: event.target.value }))} />
            </label>
          )}
        </div>
      )}

      <div className="border-t border-line-strong flex flex-col gap-3 bg-surface px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-start gap-2">
          <button
            type="button"
            onClick={() => setShowCoverImage((current) => !current)}
            className="btn btn-soft btn-sm inline-flex items-center gap-2 transition-colors"
          >
            <FaImage />
            Add Cover Image
          </button>
          <button
            type="button"
            onClick={() => setShowTags((current) => !current)}
            className="btn btn-soft btn-sm inline-flex items-center gap-2 transition-colors"
          >
            <FaTags />
            Add Tags
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {portfolioOnly ? (
            // Portfolio-owned piece (written at a school she has left): edits just
            // update her own copy — no draft/school-wall split.
            <button
              type="button"
              disabled={saving}
              onClick={() => onSave("DRAFT")}
              className="btn btn-primary btn-sm inline-flex items-center justify-center gap-2 transition-colors"
            >
              <FaEdit />
              {saving ? "Saving..." : "Save Changes"}
            </button>
          ) : (
            <>
              {(readers === "ONLY_ME" || ["DRAFT", "REJECTED"].includes(form.status)) && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => onSave("DRAFT", readers)}
                  className={`btn btn-sm inline-flex items-center justify-center gap-2 transition-colors ${readers === "ONLY_ME" ? "btn-primary" : "btn-soft"}`}
                >
                  <FaEdit />
                  {saving ? "Saving..." : readers === "ONLY_ME" ? "Save" : "Save for later"}
                </button>
              )}
              {readers !== "ONLY_ME" && (
                <button
                  type="button"
                  disabled={saving || (forMagazine && !chosenIssueOpen)}
                  title={forMagazine && !chosenIssueOpen ? "Choose a magazine first" : ""}
                  onClick={() => onSave("SUBMITTED", readers)}
                  className="btn btn-primary btn-sm inline-flex items-center justify-center gap-2 transition-colors"
                >
                  <FaPaperPlane />
                  {saving ? "Sending..." : sendLabel}
                </button>
              )}
            </>
          )}
          <button type="button" onClick={onCancel} className="btn btn-secondary btn-sm">Cancel</button>
        </div>
      </div>

      {showCoverImage ? (
        <div className="border-t border-line-strong bg-surface px-4 py-4">
          <p className="text-sm font-semibold text-ink">Cover image</p>
          <p className="mt-1 text-xs text-muted">
            This image appears at the top of your writing.
          </p>
          <ImageUploadField
            purpose="WRITING_IMAGE"
            value={form.coverImage}
            onChange={(asset) =>
              setForm((current) => ({
                ...current,
                coverImage: asset
                  ? { asset: asset.id, url: asset.url, altText: current.title }
                  : null,
              }))
            }
            label={form.coverImage ? "Replace cover image" : "Upload cover image"}
            className="mt-1"
            maxEdge={1600}
            quality={0.7}
          />
        </div>
      ) : null}

      {showTags ? (
        <div className="border-t border-line-strong bg-surface px-4 py-4">
          <label className="text-sm font-semibold text-ink" htmlFor={tagsInputId}>
            Tags
          </label>
          <p className="mt-1 text-xs text-muted">
            Add up to eight tags, separated by commas.
          </p>
          <input
            id={tagsInputId}
            type="text"
            value={(form.tags || []).join(", ")}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                tags: event.target.value
                  .split(",")
                  .map((tag) => tag.trimStart())
                  .slice(0, 8),
              }))
            }
            placeholder="science, school life, creativity"
            className="input mt-3 w-full"
          />
          {(form.tags || []).filter((tag) => tag.trim()).length ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {form.tags.filter((tag) => tag.trim()).map((tag, index) => (
                <span key={`${tag}-${index}`} className="badge badge-brand text-xs">
                  #{tag.trim().replace(/^#+/, "")}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/** Everything the student can do with one piece, and one line about what is locked. */
export function writingOptions(writing, { direct = false, onRead, onEdit, onStatusAction, onDelete }) {
  const status = String(writing.status || "DRAFT").toUpperCase();
  const act = (label, icon, action) => ({ label, icon, onSelect: () => onStatusAction(writing, action) });
  const editable = canEditWriting(writing, direct);
  const readers = writing.independent ? "" : readersNow(writing);
  let share = [];
  if (writing.isTransferredOut) {
    // From a school the student has left: only their own portfolio, never a
    // school wall.
    share = [writing.isPublished ? act("Hide from portfolio", FaLock, "MAKE_PRIVATE") : act("Show on portfolio", FaEye, "RELEASE_SCHOOL_WALL")];
  } else if (status === "DRAFT") {
    share = [{ label: "Share", icon: FaPaperPlane, onSelect: () => onEdit(writing) }];
  } else if (status !== "REJECTED") {
    share = [
      readers === "SCHOOL" && !asksForEveryone(writing) && act(direct ? "Share with everyone" : "Ask to share with everyone", FaGlobeAsia, "ASK_EVERYONE"),
      readers === "EVERYONE" && act("Share only with my school", FaSchool, "ONLY_SCHOOL"),
      act(readers === "ONLY_ME" ? "Take it back" : "Make it only mine", FaLock, "MAKE_PRIVATE"),
      writing.isMagazinePublished && act("Withdraw from magazine", FaBookOpen, "WITHDRAW_MAGAZINE"),
    ];
  }
  return {
    options: [
      { label: "Read", icon: FaEye, onSelect: () => onRead(writing) },
      editable && { label: status === "REJECTED" ? "Change it" : "Edit", icon: FaEdit, onSelect: () => onEdit(writing) },
      ...share,
      { label: "Delete", icon: FaTrash, danger: true, onSelect: () => onDelete(writing) },
    ].filter(Boolean),
    note: editable ? "" : "To change it, make it only yours first, then send it again.",
  };
}

/** The tabs worth showing: "All" and the kinds this student has. */
export function listedTabs(writings, activeTab) {
  const used = new Set(writings.map(writingTab));
  const kinds = WRITING_TABS.filter(([id]) => id !== "ALL" && (used.has(id) || id === activeTab));
  return kinds.length > 1 ? [["ALL", "All"], ...kinds] : [];
}

function WritingListItem({ writing, direct, onRead, onEdit, onStatusAction, onDelete }) {
  const status = String(writing.status || "DRAFT").toUpperCase();
  const { options, note } = writingOptions(writing, { direct, onRead, onEdit, onStatusAction, onDelete });

  return (
    <article className="card grid grid-cols-[88px_1fr] gap-3 p-3 transition-colors hover:border-brand-line sm:grid-cols-[128px_1fr] sm:gap-4">
      <WritingArt writing={writing} className="h-20 sm:h-24" />

      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2">
          <button type="button" onClick={() => onRead(writing)} className="min-w-0 flex-1 text-left">
            <h3 className="line-clamp-2 font-semibold text-ink [overflow-wrap:anywhere]">{writing.title}</h3>
          </button>
          <OptionsMenu label="Writing options" title={writing.title} options={options} note={note} className="btn-icon btn-ghost -mr-1.5 -mt-1.5 shrink-0" />
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted">
          <StatusPill writing={writing} />
          {writing.submissionSource === "MAGAZINE" && <span>School magazine</span>}
          {writing.topic && <span>Research: {writing.topic.title}</span>}
          <AppDate value={writing.updatedAt} />
          {writingTab(writing) === "PUBLISHED" && <Link href={`/student/writing/${writing.id}/readers`} className="font-semibold text-brand-strong">Likes and comments</Link>}
        </div>
        {writing.isTransferredOut && writing.schoolName && <p className="mt-1.5 text-sm text-muted">Written at {writing.schoolName}</p>}
        {writing.reviewNote && status === "REJECTED" && (
          <>
            <p className="mt-1.5 line-clamp-3 text-sm text-ink [overflow-wrap:anywhere]">{writing.reviewNote}</p>
            <button type="button" onClick={() => onEdit(writing)} className="btn btn-primary btn-sm mt-2">Change it</button>
          </>
        )}
      </div>
    </article>
  );
}

/**
 * The student's writing. Without `editId`: the list. With it ("new" or a
 * piece's id): the editor, on its own page, returning to the list when saved.
 * `idea`: the Praavyo Desk post it answers, as { title, task }.
 * `topic`: the research topic a new piece adds to; its id is "new" to start one.
 * `independent`: no school, so no school wall or magazine to send it to.
 */
export default function StudentWritingWorkspace({ editId = "", idea = null, topic = null, independent = false }) {
  const router = useRouter();
  useWorkIndicators({ enabled: !independent });
  const [student, setStudent] = useState(null);
  // Grades 11 and 12 share without the school reading first.
  const direct = Boolean(student?.hasSchool) && student.readsFirst === false;
  const hasSchool = student ? student.hasSchool !== false : !independent;
  const [writings, setWritings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(() => (editId ? "" : savedMessage));
  const [form, setForm] = useState(() => ({ ...buildEmptyForm(), title: idea?.title || "" }));
  // The form as opened, to know whether leaving would lose anything.
  const [opened, setOpened] = useState(form);
  const [readingWriting, setReadingWriting] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [activeTab, setActiveTab] = useState("ALL");
  const [editorMode, setEditorMode] = useState("WRITE");
  const formLoaded = useRef(false);

  useEffect(() => { savedMessage = ""; }, []);

  const loadWritings = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      setError("");
      const res = await fetch("/api/student/writings", { cache: "no-store" });
      const payload = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(payload.message || "Failed to load your writing space");
      }

      setStudent(payload.student || null);
      setWritings(Array.isArray(payload.writings) ? payload.writings : []);
    } catch (loadError) {
      setError(loadError.message || "Failed to load your writing space");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWritings();
  }, [loadWritings]);

  useRealtimeChannel(
    ["student-notifications", "work-indicators"],
    useCallback(() => {
      void loadWritings({ silent: true });
    }, [loadWritings])
  );

  const editing = writings.find((writing) => String(writing.id) === editId) || null;

  // Fill the form once. A live refresh must not overwrite what is being typed.
  useEffect(() => {
    if (!editing || formLoaded.current) return;
    formLoaded.current = true;
    const next = {
      id: editing.id,
      title: editing.title || "",
      content: editing.content || "",
      submissionSource: editing.submissionSource === "MAGAZINE" ? "MAGAZINE" : "FREE_WRITE",
      requestedIssue: editing.requestedIssue || "",
      readers: editing.independent ? (editing.status === "DRAFT" ? "ONLY_ME" : "EVERYONE") : editing.wantedReaders || (editing.status === "DRAFT" ? "ONLY_ME" : ""),
      answer: "",
      status: editing.status || "DRAFT",
      coverImage: editing.coverImage || null,
      tags: editing.tags || [],
    };
    setForm(next);
    setOpened(next);
  }, [editing]);

  const changed = Boolean(editId) && ["title", "content", "coverImage", "tags", "answer"]
    .some((name) => JSON.stringify(form[name]) !== JSON.stringify(opened[name]));
  useEffect(() => {
    if (!changed) return undefined;
    const warn = (event) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  const leaveEditor = async () => {
    if (changed && !(await askConfirm({ title: "Leave without saving?", message: "What you changed will be lost.", confirmLabel: "Leave", tone: "danger" }))) return;
    router.push("/student/writing");
  };

  const startEdit = (writing) => {
    if (canEditWriting(writing, direct)) router.push(`/student/writing/${writing.id}`);
    else setError("To change it, make it only yours first, then send it again.");
  };

  const handleSave = async (nextStatus = "DRAFT", readers = undefined) => {
    try {
      setSaving(true);
      setError("");
      const res = await fetch(form.id ? `/api/student/writings/${form.id}` : "/api/student/writings", {
        method: form.id ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          content: form.content,
          submissionSource: form.submissionSource,
          requestedIssue: form.requestedIssue,
          status: nextStatus,
          readers,
          answer: form.answer,
          coverImage: form.coverImage,
          tags: form.tags,
          ...(!form.id && topic && { topic: topic.id }),
        }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || "Failed to save writing");
      savedMessage = payload.message || "Writing saved";
      router.push("/student/writing");
    } catch (saveError) {
      setError(saveError.message || "Failed to save writing");
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      setSaving(true);
      setError("");
      setSuccess("");
      const res = await fetch(`/api/student/writings/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const payload = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(payload.message || "Failed to delete writing");
      }

      setDeleteTarget(null);
      setSuccess(payload.message || "Writing deleted");
      await loadWritings();
    } catch (deleteError) {
      setError(deleteError.message || "Failed to delete writing");
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const handleStatusAction = async (writing, action) => {
    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const isActionCommand =
        action === "MAKE_PRIVATE" ||
        ["RELEASE_SCHOOL_WALL", "ASK_EVERYONE", "ONLY_SCHOOL"].includes(action) ||
        String(action).startsWith("WITHDRAW_");
      const res = await fetch(`/api/student/writings/${writing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          isActionCommand
            ? { action }
            : {
                title: writing.title,
                content: writing.content,
                // Everything else as it is: a field left out was being cleared,
                // and its cover deleted.
                coverImage: writing.coverImage,
                tags: writing.tags,
                submissionSource: writing.submissionSource,
                requestedIssue: writing.requestedIssue,
                status: action,
              }
        ),
      });
      const payload = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(payload.message || "Failed to update writing");
      }

      setSuccess(payload.message || "Writing updated");
      await loadWritings();
    } catch (actionError) {
      setError(actionError.message || "Failed to update writing");
    } finally {
      setSaving(false);
    }
  };

  const tabs = listedTabs(writings, activeTab);
  const shownWritings = activeTab === "ALL" ? writings : writings.filter((writing) => writingTab(writing) === activeTab);

  if (editId) {
    const missing = editId !== "new" && !loading && !editing;
    const locked = editing && !canEditWriting(editing, direct);
    const about = topic?.title ? topic : editing?.topic;
    return (
      <div className="space-y-4 text-ink">
        <div className="flex items-center gap-3">
          <button type="button" onClick={leaveEditor} className="btn-icon btn-ghost" aria-label="Back to my writing"><FaArrowLeft aria-hidden /></button>
          <h1>{editId !== "new" ? "Edit writing" : topic?.id === "new" ? "Start your own research" : topic ? "Add your research" : "Write something new"}</h1>
        </div>
        {topic?.id === "new" && <p className="text-muted">Your title is the topic. When others can read it, they can add their research to it.</p>}
        {about && <p className="border-l-4 border-marigold pl-3 font-semibold text-ink [overflow-wrap:anywhere]">{about.title}{about.question && <span className="block font-normal text-muted">{about.question}</span>}</p>}
        {idea?.task.en && <p className="border-l-4 border-marigold pl-3 font-semibold text-ink [overflow-wrap:anywhere]">{idea.task.en}{idea.task.ne && <span lang="ne" className="block font-normal text-muted">{idea.task.ne}</span>}</p>}
        {error && <AlertBanner type="error" title="Action needed" message={error} />}
        {editing?.status === "REJECTED" && <WritingComments comments={editing.comments} title="From your school" />}
        {editId !== "new" && loading ? <LoadingState title="Opening your writing" message="One moment." />
          : missing ? !error && <AlertBanner type="error" message="This writing was not found." />
          : locked ? <AlertBanner type="info" message="Others can read this writing. To change it, make it only yours first, then send it again." />
          : (
            <WritingEditor
              form={form}
              setForm={setForm}
              editorMode={editorMode}
              setEditorMode={setEditorMode}
              saving={saving}
              onSave={handleSave}
              onCancel={leaveEditor}
              portfolioOnly={Boolean(editing?.isTransferredOut)}
              independent={editing ? Boolean(editing.independent) : !hasSchool}
              readsFirst={!direct}
              comments={editing?.comments}
            />
          )}
      </div>
    );
  }

  return (
    <div className="space-y-4 text-ink">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>Writing</h1>
        <Link href="/student/writing/new" className="btn btn-primary inline-flex items-center gap-2">
          <FaPlus aria-hidden /> Write something new
        </Link>
      </div>

      {error && <AlertBanner type="error" title="Action needed" message={error} />}
      {success && <AlertBanner type="success" message={success} />}

      {loading ? (
        <LoadingState title="Loading your writing" message="One moment." />
      ) : writings.length === 0 ? (
        <div className="card p-4"><EmptyState icon={FaFileAlt} title="No writing yet" /></div>
      ) : (
        <>
          {tabs.length > 0 && (
            <div className="tabs" role="tablist" aria-label="My writing">
              {tabs.map(([id, label]) => (
                <button key={id} type="button" role="tab" aria-selected={activeTab === id} onClick={() => setActiveTab(id)} className="tab">{label}</button>
              ))}
            </div>
          )}
          {shownWritings.length === 0 ? (
            <div className="card p-4"><EmptyState icon={FaFileAlt} title="Nothing here" /></div>
          ) : (
            <div className="space-y-3">
              {shownWritings.map((writing) => (
                <WritingListItem
                  key={writing.id}
                  writing={writing}
                  direct={direct}
                  onRead={setReadingWriting}
                  onEdit={startEdit}
                  onStatusAction={handleStatusAction}
                  onDelete={setDeleteTarget}
                />
              ))}
            </div>
          )}
        </>
      )}

      {readingWriting && (
        <WritingReader
          writing={readingWriting}
          about={<><AppDate value={readingWriting.updatedAt} />&nbsp;· {getReadTime(readingWriting.content)} min read</>}
          note={(
            <div className="mb-4 space-y-2">
              <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
                <StatusPill writing={readingWriting} />
                {getWorkflowMessage(readingWriting)}
              </p>
              <WritingComments comments={readingWriting.comments} />
              {readingWriting.beforeSchoolEdit && <WritingChanges before={readingWriting.beforeSchoolEdit} after={readingWriting} label="See what your school changed" />}
            </div>
          )}
          footer={canEditWriting(readingWriting, direct) && (
            <button type="button" onClick={() => startEdit(readingWriting)} className="btn btn-primary"><FaEdit aria-hidden /> Edit</button>
          )}
          onClose={() => setReadingWriting(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this writing?"
        message={getDeleteMessage(deleteTarget)}
        confirmLabel="Delete writing"
        tone="danger"
        busy={saving}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
