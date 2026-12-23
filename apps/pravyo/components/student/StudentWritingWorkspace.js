"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect starts async writing data loading. */

import { readJson } from "@/lib/client/readJson";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowLeft as FaArrowLeft, BookOpen as FaBookOpen, CalendarDays as FaCalendarAlt, Clock as FaClock, SquarePen as FaEdit, EllipsisVertical as FaEllipsisV, Eye as FaEye, Feather as FaFeatherAlt, FileText as FaFileAlt, Earth as FaGlobeAsia, House as FaHome, Image as FaImage, Lock as FaLock, Send as FaPaperPlane, Plus as FaPlus, School as FaSchool, Tags as FaTags, X as FaTimes, Trash2 as FaTrash } from "lucide-react";
import EmptyState from "@/components/shared/EmptyState";
import AppDate from "@/components/common/AppDate";
import ImageUploadField from "@/components/media/ImageUploadField";
import AlertBanner from "@/components/ui/AlertBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import LoadingState from "@/components/ui/LoadingState";
import WritingContent, { stripWritingMarkup } from "@/components/writing/WritingContent";
import RichWritingEditor from "@/components/writing/RichWritingEditor";
import useRealtimeChannel from "@/lib/client/useRealtimeChannel";
import useWorkIndicators from "@/lib/client/useWorkIndicators";
import { askConfirm } from "@pravyo/ui/dialogs";

const MAX_WRITING_CHARACTERS = 50000;

// One row of tabs on the student's own writing.
const WRITING_TABS = [
  ["ALL", "All"],
  ["DRAFT", "Drafts"],
  ["WAITING", "Waiting"],
  ["PUBLISHED", "Published"],
  ["REJECTED", "Returned"],
];
const TAB_META = {
  DRAFT: ["Draft", "badge-neutral"],
  WAITING: ["Waiting", "badge-warning"],
  PUBLISHED: ["Published", "badge-success"],
  REJECTED: ["Returned", "badge-danger"],
};

// Without a school the student decides, so a piece is only private or public.
const OWN_TABS = [["ALL", "All"], ["DRAFT", "Private"], ["PUBLISHED", "Public"]];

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

function getWorkflowMessage(writing, profilePublic) {
  const bucket = getLibraryBucket(writing);
  const status = String(writing.status || "DRAFT").toUpperCase();

  if (writing.independent) {
    if (status !== "APPROVED") return "Only you can see it.";
    return profilePublic ? "Everyone can read it on your profile." : "Nobody can read it yet, because your profile is private.";
  }

  if (writing.isTransferredOut) {
    return `Written at ${writing.schoolName || "your previous school"}. It stays in your portfolio — you can edit, hide, or delete it anytime.`;
  }

  if (writing.isMagazinePublished && !writing.magazineIssue) {
    return "Selected writing with an old magazine placement. Make it private or withdraw from magazine to clean it up.";
  }

  if (bucket === "MAGAZINE") {
    return "Published in your school magazine and visible to students from your school.";
  }

  if (status === "DRAFT") {
    return "Private writing. Keep editing, then post it to your school when it is ready.";
  }

  if (status === "SUBMITTED") {
    return "Sent to your school. It appears on the school wall once your school turns it on.";
  }

  if (status === "APPROVED") {
    return "Selected by your school for the magazine or homepage.";
  }

  if (status === "REJECTED") {
    return "Private writing. Keep editing, then post it to school when it is ready.";
  }

  return "Writing is saved in your library.";
}

function isLockedPublishedWriting(writing) {
  return Boolean(
    writing?.isMagazinePublished ||
      writing?.isPublished ||
      writing?.isGlobalWallPublished
  );
}

function canEditWriting(writing) {
  // A piece from a school she has left is portfolio-owned — always editable.
  if (writing?.isTransferredOut) return true;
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

// The public surfaces a writing is currently live on, so the student always
// knows where their post appears right now (or that it is private). After a
// transfer, the origin school's wall/global wall drop off here automatically.
function getPlacements(writing) {
  return [
    writing.showOnSchoolWall
      ? { key: "wall", label: "School Wall", icon: FaSchool }
      : isWaitingForSchool(writing)
        ? { key: "waiting", label: "Waiting for school", icon: FaSchool }
        : null,
    writing.isMagazinePublished
      ? { key: "magazine", label: "School Magazine", icon: FaBookOpen }
      : writing.submissionSource === "MAGAZINE" && String(writing.status || "").toUpperCase() !== "DRAFT"
        ? { key: "magazine-sent", label: "Sent to magazine", icon: FaBookOpen }
        : null,
    writing.isPublished
      ? { key: "home", label: "Homepage", icon: FaHome }
      : null,
    writing.isGlobalWallPublished
      ? { key: "global", label: "Global Wall", icon: FaGlobeAsia }
      : null,
  ].filter(Boolean);
}

function getWithdrawalActions(writing) {
  return [
    writing.showOnSchoolWall
      ? {
          label: "Withdraw from school wall",
          icon: FaSchool,
          action: "WITHDRAW_SCHOOL_WALL",
        }
      : null,
    writing.isPublished
      ? {
          label: "Withdraw from homepage",
          icon: FaHome,
          action: "WITHDRAW_HOMEPAGE",
        }
      : null,
    writing.isMagazinePublished
      ? {
          label: "Withdraw from magazine",
          icon: FaBookOpen,
          action: "WITHDRAW_MAGAZINE",
        }
      : null,
    writing.isGlobalWallPublished
      ? {
          label: "Withdraw from global wall",
          icon: FaGlobeAsia,
          action: "WITHDRAW_GLOBAL_WALL",
        }
      : null,
  ].filter(Boolean);
}

// Posted free writing the school has not put on the wall yet. Only the school
// or the grade's class teacher turns the wall on (owner, 2026-11-22), so the
// student sees that it is waiting rather than a button to do it herself.
function isWaitingForSchool(writing) {
  const status = String(writing?.status || "DRAFT").toUpperCase();
  return Boolean(
    writing &&
      !writing.isTransferredOut &&
      !writing.independent &&
      writing.submissionSource !== "MAGAZINE" &&
      ["SUBMITTED", "APPROVED"].includes(status) &&
      !writing.showOnSchoolWall &&
      !writing.isMagazinePublished &&
      !writing.isPublished &&
      !writing.isGlobalWallPublished
  );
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
    // The magazine (open for writing) it is written for.
    requestedIssue: "",
    status: "DRAFT",
    coverImage: null,
    tags: [],
  };
}

function StatusPill({ writing }) {
  const [name, tone] = TAB_META[writingTab(writing)];
  const label = writing.independent ? { Draft: "Private", Published: "Public" }[name] : name;
  return <span className={`badge ${tone}`}>{label}</span>;
}

function PlacementRow({ writing, className = "" }) {
  // Its status already says who can see it.
  if (writing.independent) return null;
  const placements = getPlacements(writing);

  return (
    <div className={`flex flex-wrap items-center gap-1.5 text-2xs font-semibold ${className}`}>
      <span className="text-muted">
        {placements.length ? "Showing on:" : "Visibility:"}
      </span>
      {placements.length ? (
        placements.map((placement) => {
          const Icon = placement.icon;
          return (
            <span
              key={placement.key}
              className="inline-flex items-center gap-1 rounded-full border border-success-line bg-success-soft px-2 py-0.5 text-success"
            >
              <Icon className="text-2xs" />
              {placement.label}
            </span>
          );
        })
      ) : (
        <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2 py-0.5 text-muted">
          <FaLock className="text-2xs" />
          Private — not shown publicly
        </span>
      )}
    </div>
  );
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

      {!portfolioOnly && !independent && (
        <div className="flex flex-col gap-2 px-4 pt-4 sm:flex-row sm:items-center">
          <span className="text-xs font-semibold text-muted">Send to</span>
          <div role="group" aria-label="Send to" className="grid grid-cols-2 rounded-control border border-line bg-surface-2 p-0.5 sm:inline-grid">
            {[
              { id: "FREE_WRITE", label: "School wall", icon: FaSchool },
              { id: "MAGAZINE", label: "School magazine", icon: FaBookOpen },
            ].map(({ id, label, icon: Icon }) => {
              const on = (form.submissionSource || "FREE_WRITE") === id;
              return (
                <button key={id} type="button" aria-pressed={on}
                  onClick={() => setForm((current) => ({ ...current, submissionSource: id }))}
                  className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-control px-3 py-1.5 text-sm font-semibold transition-colors ${on ? "bg-brand text-white shadow-card" : "text-muted hover:text-ink"}`}>
                  <Icon aria-hidden /> {label}
                </button>
              );
            })}
          </div>
          <span className="text-xs text-muted">
            {forMagazine
              ? "Your school chooses which writing goes into the magazine. It does not appear on the school wall."
              : "Classmates see it on the school wall once your school turns it on."}
          </span>
        </div>
      )}

      {!portfolioOnly && forMagazine && (
        <div className="px-4 pt-3">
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
              <button
                type="button"
                disabled={saving}
                onClick={() => onSave("DRAFT")}
                className="btn btn-soft btn-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                {independent ? <FaLock /> : <FaEdit />}
                {saving ? "Saving..." : independent ? "Save as private" : form.id ? "Update Private" : "Save Private"}
              </button>
              <button
                type="button"
                disabled={saving || (forMagazine && !chosenIssueOpen)}
                title={forMagazine && !chosenIssueOpen ? "Choose a magazine first" : ""}
                onClick={() => onSave("SUBMITTED")}
                className="btn btn-primary btn-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                {independent ? <FaGlobeAsia /> : <FaPaperPlane />}
                {saving
                  ? "Sending..."
                  : independent
                    ? "Post as public"
                    : form.submissionSource === "MAGAZINE"
                    ? "Send to Magazine"
                    : "Post to School Wall"}
              </button>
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
            hint={null}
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

function WritingListItem({
  writing,
  onRead,
  onEdit,
  onStatusAction,
  onDelete,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const status = String(writing.status || "DRAFT").toUpperCase();
  const isPrivate = status === "DRAFT" || status === "REJECTED";
  const isTransferredOut = Boolean(writing.isTransferredOut);
  // For a piece from a school she has left, the actions are portfolio-only
  // (show/hide), never school-wall posting.
  const primaryStatusAction = isTransferredOut
    ? writing.isPublished
      ? { label: "Hide from portfolio", icon: FaLock, action: "MAKE_PRIVATE" }
      : { label: "Show on portfolio", icon: FaEye, action: "RELEASE_SCHOOL_WALL" }
    : isPrivate
    ? {
        label: writing.independent ? "Make public" : "Post to school wall",
        icon: writing.independent ? FaGlobeAsia : FaPaperPlane,
        action: "SUBMITTED",
      }
    : {
        label: "Make private",
        icon: FaLock,
        action: "MAKE_PRIVATE",
      };
  const PrimaryStatusIcon = primaryStatusAction.icon;
  const editAllowed = canEditWriting(writing);
  // School-wall / homepage / magazine actions don't apply once she has left.
  const withdrawalActions = isTransferredOut ? [] : getWithdrawalActions(writing);

  const runMenuAction = (callback) => {
    setMenuOpen(false);
    callback();
  };

  return (
    <article className="card grid grid-cols-[88px_1fr] gap-3 p-3 transition-colors hover:border-brand-line sm:grid-cols-[128px_1fr] sm:gap-4">
      <WritingArt writing={writing} className="h-20 sm:h-24" />

      <div className="min-w-0">
        <div className="flex items-start justify-between gap-2">
          <button type="button" onClick={() => onRead(writing)} className="min-w-0 flex-1 text-left">
            <h3 className="line-clamp-2 font-semibold text-ink [overflow-wrap:anywhere]">{writing.title}</h3>
          </button>
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((current) => !current)}
              onBlur={(event) => {
                if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) {
                  setMenuOpen(false);
                }
              }}
              className="btn-icon btn-ghost flex items-center justify-center transition-colors"
              aria-label="Writing options"
              aria-expanded={menuOpen}
            >
              <FaEllipsisV />
            </button>
            {menuOpen && (
              <div
                className="card absolute right-0 top-10 z-20 w-64 overflow-hidden py-1 text-sm font-semibold text-ink shadow-pop"
                onMouseDown={(event) => event.preventDefault()}
              >
                <button
                  type="button"
                  onClick={() => runMenuAction(() => onRead(writing))}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-surface"
                >
                  <FaEye className="text-brand-strong" />
                  Read
                </button>
                {editAllowed ? (
                  <button
                    type="button"
                    onClick={() => runMenuAction(() => onEdit(writing))}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-surface"
                  >
                    <FaEdit className="text-brand-strong" />
                    Edit
                  </button>
                ) : (
                  <div className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs leading-5 text-muted">
                    <FaLock className="mt-0.5 shrink-0 text-brand-strong" />
                    Editing is locked while published
                  </div>
                )}
                <button
                  type="button"
                  onClick={() =>
                    runMenuAction(() =>
                      onStatusAction(writing, primaryStatusAction.action)
                    )
                  }
                  className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-surface"
                >
                  <PrimaryStatusIcon className="text-brand-strong" />
                  {primaryStatusAction.label}
                </button>
                {withdrawalActions.map((withdrawAction) => {
                  const WithdrawIcon = withdrawAction.icon;
                  return (
                    <button
                      key={withdrawAction.action}
                      type="button"
                      onClick={() =>
                        runMenuAction(() =>
                          onStatusAction(writing, withdrawAction.action)
                        )
                      }
                      className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-surface"
                    >
                      <WithdrawIcon className="text-brand-strong" />
                      {withdrawAction.label}
                    </button>
                  );
                })}
                {(writing.isPublished || writing.isMagazinePublished) && (
                  <div className="border-t border-line px-3 py-2 text-xs font-semibold leading-5 text-muted">
                    Homepage and magazine placement are selected by your school.
                    Repost after editing so your school can select it again.
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => runMenuAction(() => onDelete(writing))}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-danger hover:bg-danger-soft"
                >
                  <FaTrash />
                  Delete
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted">
          <StatusPill writing={writing} />
          {writing.submissionSource === "MAGAZINE" && <span>School magazine</span>}
          <AppDate value={writing.updatedAt} />
        </div>
        {isTransferredOut && writing.schoolName && <p className="mt-1.5 text-sm text-muted">Written at {writing.schoolName}</p>}
        {writing.reviewNote && status === "REJECTED" && <p className="mt-1.5 text-sm text-danger">{writing.reviewNote}</p>}
      </div>
    </article>
  );
}

/**
 * The student's writing. Without `editId`: the list. With it ("new" or a
 * piece's id): the editor, on its own page, returning to the list when saved.
 * `independent`: no school, so no school wall or magazine to send it to.
 */
export default function StudentWritingWorkspace({ editId = "", independent = false }) {
  const router = useRouter();
  useWorkIndicators({ enabled: !independent });
  const [student, setStudent] = useState(null);
  const hasSchool = student ? student.hasSchool !== false : !independent;
  const [writings, setWritings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(() => (editId ? "" : savedMessage));
  const [form, setForm] = useState(buildEmptyForm);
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
      status: editing.status || "DRAFT",
      coverImage: editing.coverImage || null,
      tags: editing.tags || [],
    };
    setForm(next);
    setOpened(next);
  }, [editing]);

  const changed = Boolean(editId) && ["title", "content", "coverImage", "tags"]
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
    if (canEditWriting(writing)) router.push(`/student/writing/${writing.id}`);
    else setError("Make this writing private before editing published work.");
  };

  const handleSave = async (nextStatus = "DRAFT") => {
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
          coverImage: form.coverImage,
          tags: form.tags,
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
        action === "RELEASE_SCHOOL_WALL" ||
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

  const shownWritings = activeTab === "ALL" ? writings : writings.filter((writing) => writingTab(writing) === activeTab);

  if (editId) {
    const missing = editId !== "new" && !loading && !editing;
    const locked = editing && !canEditWriting(editing);
    return (
      <div className="space-y-4 text-ink">
        <div className="flex items-center gap-3">
          <button type="button" onClick={leaveEditor} className="btn-icon btn-ghost" aria-label="Back to my writing"><FaArrowLeft aria-hidden /></button>
          <h1>{editId === "new" ? "Write something new" : "Edit writing"}</h1>
        </div>
        {error && <AlertBanner type="error" title="Action needed" message={error} />}
        {editId !== "new" && loading ? <LoadingState title="Opening your writing" message="One moment." />
          : missing ? !error && <AlertBanner type="error" message="This writing was not found." />
          : locked ? <AlertBanner type="info" message="This writing is published. Make it private before you edit it." />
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
          {student && !student.profilePublic && writings.some((writing) => writing.independent && writing.status === "APPROVED") && (
            <AlertBanner type="info" message={<>Your profile is private, so nobody can read your public writing yet. <Link href="/student/journey/manage" className="font-semibold underline">Manage profile</Link></>} />
          )}
          <div className="tabs max-w-full" role="tablist" aria-label="My writing">
            {(hasSchool ? WRITING_TABS : OWN_TABS).map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={activeTab === id} onClick={() => setActiveTab(id)} className="tab">{label}</button>
            ))}
          </div>
          {shownWritings.length === 0 ? (
            <div className="card p-4"><EmptyState icon={FaFileAlt} title="Nothing here" /></div>
          ) : (
            <div className="space-y-3">
              {shownWritings.map((writing) => (
                <WritingListItem
                  key={writing.id}
                  writing={writing}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4">
          <div className="card max-h-[92vh] w-full max-w-5xl overflow-y-auto shadow-pop">
            <div className="grid gap-5 p-5 md:p-6 xl:grid-cols-[1fr_0.48fr]">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill writing={readingWriting} />
                  {readingWriting.submissionSource === "MAGAZINE" && <span className="badge badge-neutral">School magazine</span>}
                </div>
                <h2 className="mt-4 font-semibold leading-tight text-ink">
                  {readingWriting.title}
                </h2>
                <p className="mt-3 max-w-2xl rounded-control border border-line-strong bg-surface px-4 py-3 text-sm font-semibold leading-6 text-muted">
                  {getWorkflowMessage(readingWriting, student?.profilePublic)}
                </p>
                <PlacementRow writing={readingWriting} className="mt-3" />
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <FaCalendarAlt />
                    Updated <AppDate value={readingWriting.updatedAt} mode="dateTime" />
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <FaClock />
                    {getReadTime(readingWriting.content)} min read
                  </span>
                </div>
              </div>

              <div className="flex items-start justify-between gap-3">
                <WritingArt writing={readingWriting} className="h-32 flex-1" />
              </div>
            </div>

            <article className="card mx-5 mb-5 mt-5 p-5 md:mx-8 md:p-7">
              {readingWriting.coverImage?.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={readingWriting.coverImage.url}
                  alt={readingWriting.coverImage.altText || readingWriting.title || "Writing cover"}
                  className="mb-4 max-h-[28rem] w-full rounded-card object-cover"
                />
              ) : null}
              {readingWriting.tags?.length ? (
                <div className="mb-5 flex flex-wrap gap-2">
                  {readingWriting.tags.map((tag) => (
                    <span key={tag} className="badge badge-brand text-xs">
                      #{tag}
                    </span>
                  ))}
                </div>
              ) : null}
              <WritingContent
                content={readingWriting.content}
                className="text-base leading-7 text-ink md:text-lg"
              />
            </article>

            <div className="flex flex-wrap gap-3 border-t border-line-strong bg-surface px-5 py-4 md:px-6">
              <button
                type="button"
                onClick={() => setReadingWriting(null)}
                className="btn btn-secondary inline-flex items-center gap-2 transition-colors"
              >
                <FaArrowLeft />
                Back to writing
              </button>
              {canEditWriting(readingWriting) && (
                <button
                  type="button"
                  onClick={() => startEdit(readingWriting)}
                  className="btn btn-primary inline-flex items-center gap-2 transition-colors"
                >
                  <FaEdit />
                  Edit
                </button>
              )}
            </div>
          </div>
        </div>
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
