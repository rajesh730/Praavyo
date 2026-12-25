"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect starts async academic-year loading. */

import { readJson } from "@/lib/client/readJson";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CircleArrowUp as FiArrowUpCircle, CircleCheck, Undo2 } from "lucide-react";
import AlertBanner from "@/components/ui/AlertBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Modal from "@/components/shared/Modal";
import AppDate from "@/components/common/AppDate";
import { academicYearDisplayLabel } from "@pravyo/core/nepaliDate";

const SUMMARY_FIELDS = [
  ["admitted", "admitted"],
  ["promoted", "promoted"],
  ["retained", "repeated"],
  ["graduated", "graduated"],
  ["transferredIn", "transferred in"],
  ["transferredOut", "transferred out"],
];

/** "4 admitted · 120 promoted", without the zeros. */
const yearCounts = (summary) =>
  SUMMARY_FIELDS.filter(([key]) => summary?.[key] > 0).map(([key, words]) => `${summary[key]} ${words}`).join("\u00a0· ");

/** One school year in the list: its name and what happened in it. */
export function YearLine({ name, year }) {
  const counts = yearCounts(year.summary);
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-ink">{name}</span>
        {counts && <span className="block text-sm text-muted">{counts}</span>}
      </span>
      {year.status === "ACTIVE" && <span className="badge badge-success shrink-0">This year</span>}
    </li>
  );
}

function displayYear(year) {
  return academicYearDisplayLabel(year?.year, {
    yearStart: year?.yearStart,
    calendar: year?.calendar,
  });
}

export default function AcademicYearManager() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [calendar, setCalendar] = useState("AD");
  const [savingCalendar, setSavingCalendar] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Promotion flow
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [preview, setPreview] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [retained, setRetained] = useState(() => new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [promoting, setPromoting] = useState(false);
  const [promoteResult, setPromoteResult] = useState(null);
  // Typed confirmation: the new year, exactly as shown.
  const [confirmText, setConfirmText] = useState("");
  // Undo the last promotion (lib/promotionUndo.js).
  const [undoInfo, setUndoInfo] = useState(null);
  const [undoOpen, setUndoOpen] = useState(false);
  const [undoing, setUndoing] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [res, undoRes] = await Promise.all([
        fetch("/api/school/academic-year", { cache: "no-store" }),
        fetch("/api/school/academic-year/undo-promotion", { cache: "no-store" }),
      ]);
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.message || "Failed to load academic year");
      setData(json.data);
      setCalendar(json.data?.calendar || "AD");
      const undoJson = await undoRes.json().catch(() => ({}));
      setUndoInfo(undoRes.ok ? undoJson.data : null);
    } catch (error) {
      setFeedback({ type: "error", title: "Could not load", message: error.message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveCalendar = async () => {
    try {
      setSavingCalendar(true);
      setFeedback(null);
      const res = await fetch("/api/school/academic-year", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ calendar }),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.message || "Failed to save");
      setFeedback({
        type: "success",
        title: "Saved",
        message: "Academic calendar updated.",
      });
      await load();
    } catch (error) {
      setFeedback({ type: "error", title: "Save failed", message: error.message });
    } finally {
      setSavingCalendar(false);
    }
  };

  const openPromote = async () => {
    setPromoteResult(null);
    setRetained(new Set());
    setPromoteOpen(true);
    try {
      setPreviewLoading(true);
      const res = await fetch("/api/school/academic-year/promote", {
        cache: "no-store",
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.message || "Failed to build preview");
      setPreview(json.data);
    } catch (error) {
      setFeedback({ type: "error", title: "Preview failed", message: error.message });
      setPromoteOpen(false);
    } finally {
      setPreviewLoading(false);
    }
  };

  const toggleStudent = (id) => {
    setRetained((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleGradeRetain = (students, retainAll) => {
    setRetained((prev) => {
      const next = new Set(prev);
      students.forEach((s) => {
        if (retainAll) next.add(s.id);
        else next.delete(s.id);
      });
      return next;
    });
  };

  const runPromotion = async () => {
    try {
      setPromoting(true);
      setConfirmOpen(false);
      const res = await fetch("/api/school/academic-year/promote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirm: true,
          confirmYear: confirmText,
          retainStudentIds: Array.from(retained),
        }),
      });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.message || "Promotion failed");
      setPromoteResult(json.data);
      setFeedback({ type: "success", title: "Promotion complete", message: json.message });
      await load();
    } catch (error) {
      setFeedback({ type: "error", title: "Promotion failed", message: error.message });
    } finally {
      setPromoting(false);
    }
  };

  const nextYearLabel = displayYear(preview?.nextYear) || String(preview?.nextYear?.yearStart || "");
  const confirmMatches =
    Boolean(confirmText.trim()) &&
    [nextYearLabel, preview?.nextYear?.year, String(preview?.nextYear?.yearStart || "")]
      .filter(Boolean)
      .some((value) => String(value).trim().toLowerCase() === confirmText.trim().toLowerCase());

  const undoPromotion = async () => {
    try {
      setUndoing(true);
      const res = await fetch("/api/school/academic-year/undo-promotion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || "The promotion could not be undone.");
      setFeedback({ type: "success", title: "Promotion undone", message: json.message });
      setUndoOpen(false);
      await load();
    } catch (error) {
      setFeedback({ type: "error", title: "Undo failed", message: error.message });
      setUndoOpen(false);
    } finally {
      setUndoing(false);
    }
  };

  const promoteCounts = useMemo(() => {
    if (!preview) return { promote: 0, retain: 0, graduate: 0 };
    let promote = 0;
    let retain = 0;
    let graduate = 0;
    preview.grades.forEach((group) => {
      group.students.forEach((s) => {
        if (retained.has(s.id)) retain += 1;
        else if (group.graduates) graduate += 1;
        else promote += 1;
      });
    });
    return { promote, retain, graduate };
  }, [preview, retained]);

  if (loading) {
    return (
      <div className="card p-4 sm:p-5">
        <div className="skeleton h-6 w-48 rounded-control" />
        <div className="skeleton mt-4 h-20 w-full rounded-control" />
      </div>
    );
  }

  const current = data?.current;

  return (
    <div className="space-y-4">
      {feedback && (
        <AlertBanner
          type={feedback.type}
          title={feedback.title}
          message={feedback.message}
        />
      )}

      <section className="card space-y-4 p-4 sm:p-5" aria-labelledby="year-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="year-heading" className="text-sm font-semibold text-muted">School year</h2>
            <p className="text-2xl font-semibold text-ink">{displayYear(current) || "—"}</p>
          </div>
          <button type="button" onClick={openPromote} className="btn btn-primary max-sm:w-full">
            <FiArrowUpCircle aria-hidden /> Promote to {displayYear(data?.upcoming) || "next year"}
          </button>
        </div>
        <p className="text-sm text-muted">Every student moves up one grade. You choose who repeats before it runs.</p>

        {undoInfo?.run?.status === "COMPLETED" && (
          <div className="rounded-card border border-warning-line bg-warning-soft p-4">
            <p className="text-sm font-semibold text-ink">
              Promoted to {displayYear(undoInfo.run.toYear) || undoInfo.run.toYear.year} on <AppDate value={undoInfo.run.createdAt} />
            </p>
            <p className="mt-1 text-sm text-body">
              {undoInfo.available
                ? `Done by mistake? You can put everything back within ${undoInfo.windowDays} days.`
                : undoInfo.blocker}
            </p>
            {undoInfo.available && (
              <button type="button" onClick={() => setUndoOpen(true)} disabled={undoing} className="btn btn-secondary mt-3">
                <Undo2 aria-hidden /> Undo last promotion
              </button>
            )}
          </div>
        )}

        <div className="flex items-end gap-2 border-t border-line pt-4">
          <label className="min-w-0 flex-1 sm:max-w-60">
            <span className="label">Year written in</span>
            <select value={calendar} onChange={(e) => setCalendar(e.target.value)} className="input w-full">
              <option value="BS">B.S. (2083)</option>
              <option value="AD">A.D. (2026)</option>
            </select>
          </label>
          {calendar !== data?.calendar && (
            <button type="button" onClick={saveCalendar} disabled={savingCalendar} className="btn btn-primary">
              {savingCalendar ? "Saving…" : "Save"}
            </button>
          )}
        </div>
      </section>

      {data?.history?.length > 0 && (
        <section>
          <h2 className="mb-2 text-lg">All school years</h2>
          <ul className="card m-0 list-none divide-y divide-line overflow-hidden p-0">
            {data.history.map((year) => <YearLine key={year._id} name={displayYear(year)} year={year} />)}
          </ul>
        </section>
      )}

      {/* Promotion review modal */}
      {promoteOpen && (
        <Modal
          title={`Promote to ${displayYear(preview?.nextYear) || "next year"}`}
          about={promoteResult ? "" : "Untick a student who repeats the grade."}
          size="lg"
          keepOpen={!promoteResult}
          onClose={() => setPromoteOpen(false)}
          footer={promoteResult ? (
            <button type="button" onClick={() => setPromoteOpen(false)} className="btn btn-primary">Done</button>
          ) : !previewLoading && (
            <>
              <p className="mr-auto text-sm font-normal text-muted">
                {[[promoteCounts.promote, "go up"], [promoteCounts.retain, "repeat"], [promoteCounts.graduate, "graduate"]]
                  .filter(([count]) => count > 0).map(([count, words]) => `${count} ${words}`).join("\u00a0· ")}
              </p>
              <button
                type="button"
                onClick={() => {
                  setConfirmText("");
                  setConfirmOpen(true);
                }}
                disabled={promoting}
                className="btn btn-primary"
              >
                <FiArrowUpCircle aria-hidden /> Run promotion
              </button>
            </>
          )}
        >
              {previewLoading ? (
                <div className="space-y-3">
                  <div className="skeleton h-16 w-full rounded-control" />
                  <div className="skeleton h-16 w-full rounded-control" />
                </div>
              ) : promoteResult ? (
                <div className="space-y-4">
                  <div className="py-6 text-center">
                    <CircleCheck className="mx-auto h-14 w-14 text-success" aria-hidden />
                    <h3 className="mt-4">{displayYear(promoteResult.nextYear) || "The new year"} has started</h3>
                    <p className="mt-1 text-sm text-muted">{yearCounts(promoteResult.summary)}</p>
                  </div>
                  {promoteResult.failures?.length > 0 && (
                    <div className="rounded-card border border-warning-line bg-warning-soft p-4">
                      <p className="text-sm font-semibold text-warning">
                        {promoteResult.failures.length} {promoteResult.failures.length === 1 ? "student needs" : "students need"} attention
                      </p>
                      <ul className="mt-2 space-y-1 text-xs text-warning">
                        {promoteResult.failures.map((f) => (
                          <li key={f.id}>
                            {f.name} ({f.grade}, roll {f.rollNumber}) — {f.reason}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              ) : preview && preview.totalStudents === 0 ? (
                <p className="text-sm text-muted">
                  There are no students to move up. This only opens {displayYear(preview?.nextYear)}.
                </p>
              ) : (
                <div className="space-y-4">
                  {preview?.grades
                    ?.filter((g) => g.count > 0)
                    .map((group) => {
                      const allRetained = group.students.every((s) =>
                        retained.has(s.id)
                      );
                      return (
                        <div
                          key={group.grade}
                          className="card p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-ink">
                              {group.grade}{" "}
                              <span className="text-muted">→</span>{" "}
                              {group.graduates ? (
                                <span className="text-warning">Graduates</span>
                              ) : (
                                group.nextGrade
                              )}
                              <span className="ml-2 text-xs font-normal text-muted">
                                {group.count} students
                              </span>
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                toggleGradeRetain(group.students, !allRetained)
                              }
                              className="text-xs font-semibold text-brand hover:text-brand-strong"
                            >
                              {allRetained ? "Tick all" : "Untick all"}
                            </button>
                          </div>
                          <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
                            {group.students.map((s) => {
                              const isRetained = retained.has(s.id);
                              return (
                                <label
                                  key={s.id}
                                  className="flex min-h-10 cursor-pointer items-center gap-2 rounded-control px-2 text-sm text-ink hover:bg-surface-2"
                                >
                                  <input
                                    type="checkbox"
                                    checked={!isRetained}
                                    onChange={() => toggleStudent(s.id)}
                                    className="rounded-control border-line-strong bg-surface text-success"
                                  />
                                  <span className="truncate">
                                    {s.name}
                                    <span className="ml-1 text-xs text-muted">
                                      roll {s.rollNumber}
                                    </span>
                                  </span>
                                  {isRetained && (
                                    <span className="badge badge-warning ml-auto font-semibold">
                                      Repeats
                                    </span>
                                  )}
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
        </Modal>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title={`Promote to ${nextYearLabel || "next year"}?`}
        message={`${promoteCounts.promote} students go up${promoteCounts.retain ? `, ${promoteCounts.retain} repeat` : ""}${promoteCounts.graduate ? `, ${promoteCounts.graduate} graduate` : ""}. You can undo this within 30 days, as long as nothing has been recorded in the new year.`}
        confirmLabel="Yes, promote"
        tone="warning"
        busy={promoting}
        confirmDisabled={!confirmMatches}
        onClose={() => setConfirmOpen(false)}
        onConfirm={runPromotion}
      >
        <label className="mt-3 block text-sm text-ink">
          Type <strong className="font-semibold">{nextYearLabel}</strong> to confirm
          <input
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            autoComplete="off"
            aria-label={`Type ${nextYearLabel} to confirm`}
            className="input mt-1.5 w-full"
          />
        </label>
      </ConfirmDialog>

      <ConfirmDialog
        open={undoOpen}
        title="Undo the last promotion?"
        message={`Every student goes back to the grade, section, roll number and status they had before the promotion, ${
          undoInfo?.run ? displayYear(undoInfo.run.fromYear) || undoInfo.run.fromYear.year : "the previous year"
        } becomes the current year again, and ${
          undoInfo?.run ? displayYear(undoInfo.run.toYear) || undoInfo.run.toYear.year : "the new year"
        } is removed. Graduated students return to the roll.`}
        confirmLabel="Yes, undo promotion"
        tone="warning"
        busy={undoing}
        onClose={() => setUndoOpen(false)}
        onConfirm={undoPromotion}
      />
    </div>
  );
}
