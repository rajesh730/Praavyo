"use client";

import { useCallback, useEffect, useState } from "react";
import { CircleAlert, CircleCheck, LoaderCircle, Plus, X } from "lucide-react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { sortGrades } from "@/lib/academics/schoolGrades";

/** The grades offered now, with how many students each has. Only a grade without students can go. */
export function GradeList({ grades, counts, onRemove, busy = "", disabled = false }) {
  return (
    <ul className="flex list-none flex-wrap gap-2 p-0">
      {grades.map((grade) => {
        const students = counts[grade] || 0;
        const removable = !students && grades.length > 1;
        return (
          <li key={grade} className={`flex min-h-10 items-center rounded-full border border-line-strong bg-surface text-sm font-semibold text-ink ${removable ? "pl-3.5 pr-0.5" : "px-3.5"}`}>
            <span>{grade}{students > 0 && <span className="font-normal text-muted">&nbsp;· {students}<span className="max-sm:sr-only"> {students === 1 ? "student" : "students"}</span></span>}</span>
            {removable && (
              <button
                type="button"
                onClick={() => onRemove(grade)}
                disabled={disabled}
                aria-label={`Remove ${grade}`}
                className="btn-icon btn-ghost btn-sm rounded-full text-muted hover:!bg-danger-soft hover:!text-danger"
              >
                {busy === grade ? <LoaderCircle className="animate-spin" aria-hidden /> : <X aria-hidden />}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Settings → Academic Setup → Grades. The grades chosen at signup are only
 * a start: the school adds or removes grades here (Nursery, LKG, UKG,
 * Grade 1–12), and every grade list in Praavyo follows.
 *
 * Each change saves at once — there is no separate save button, so a grade
 * can never look added without being saved. Removing asks first.
 *
 * Removing a grade only stops offering it. Students, sections, subjects,
 * exams and results are never touched, and a grade that still has students
 * on the roll cannot be removed until they are moved.
 */
export default function GradeManagementPanel({ onSaved }) {
  const [grades, setGrades] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [counts, setCounts] = useState({});
  const [state, setState] = useState({ loading: true, busy: "", error: "", notice: "" });
  const [removeTarget, setRemoveTarget] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/school/grade-structure?counts=1", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || json.error || "Grades could not be loaded.");
      setGrades((json.grades || []).map((grade) => grade.name || grade));
      setCatalog(json.catalog || []);
      setCounts(json.studentCounts || {});
      setState((current) => ({ ...current, loading: false }));
    } catch (error) {
      setState((current) => ({ ...current, loading: false, error: error.message }));
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  const addable = catalog.filter((item) => !grades.includes(item.name));

  /** Save `next` as the school's grades now. */
  async function save(next, { busy, done }) {
    setState((current) => ({ ...current, busy, error: "", notice: "" }));
    try {
      const res = await fetch("/api/school/grade-structure", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ grades: next }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || "Grades could not be saved.");
      const saved = json.data?.grades || next;
      setGrades(saved);
      onSaved?.(saved);
      // Show what the server now holds (and fresh student counts), never
      // just what was sent.
      await load();
      setState((current) => ({ ...current, busy: "", notice: done }));
      return true;
    } catch (error) {
      setState((current) => ({ ...current, busy: "", error: error.message }));
      return false;
    }
  }

  const add = (grade) =>
    save(sortGrades([...grades, grade]), {
      busy: grade,
      done: `${grade} added.`,
    });

  async function confirmRemove() {
    const grade = removeTarget;
    // Success or refusal (e.g. students still in the grade), the dialog
    // closes and the message above says what happened.
    await save(
      grades.filter((item) => item !== grade),
      { busy: grade, done: `${grade} removed.` }
    );
    setRemoveTarget("");
  }

  if (state.loading) {
    return (
      <div className="card space-y-3 p-4 sm:p-5">
        <div className="skeleton h-5 w-1/3" />
        <div className="skeleton h-10 w-full" />
        <div className="skeleton h-10 w-2/3" />
      </div>
    );
  }

  const working = Boolean(state.busy);

  return (
    <section className="card space-y-4 p-4 sm:p-5" aria-labelledby="grades-heading">
      <div>
        <h2 id="grades-heading" className="text-lg font-semibold text-ink">Grades</h2>
        <p className="mt-0.5 text-sm text-muted">A grade with students can&apos;t be removed. Removing a grade never deletes its records.</p>
      </div>

      {state.error && (
        <p role="alert" className="flex items-start gap-2 rounded-card border border-danger-line bg-danger-soft p-3 text-sm text-danger">
          <CircleAlert className="mt-0.5 shrink-0" aria-hidden /> {state.error}
        </p>
      )}
      {state.notice && !state.error && (
        <p role="status" className="flex items-center gap-2 rounded-card border border-success-line bg-success-soft p-3 text-sm text-success">
          <CircleCheck aria-hidden /> {state.notice}
        </p>
      )}

      <GradeList grades={grades} counts={counts} onRemove={setRemoveTarget} busy={state.busy} disabled={working} />

      {addable.length > 0 && (
        <div>
          <h3 className="label">Add a grade</h3>
          <div className="flex flex-wrap gap-2">
            {addable.map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() => add(item.name)}
                disabled={working}
                className="btn btn-sm min-h-10 rounded-full border border-dashed border-line-strong bg-surface text-body hover:border-brand-line hover:bg-surface-2"
              >
                {state.busy === item.name ? <LoaderCircle className="animate-spin" aria-hidden /> : <Plus aria-hidden />} {item.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title={`Remove ${removeTarget}?`}
        message={`${removeTarget} leaves every grade list in Praavyo. Past students, exams, results and sections stay saved and come back if you add it again.`}
        confirmLabel={`Remove ${removeTarget}`}
        tone="danger"
        busy={working}
        onClose={() => setRemoveTarget("")}
        onConfirm={confirmRemove}
      />
    </section>
  );
}
