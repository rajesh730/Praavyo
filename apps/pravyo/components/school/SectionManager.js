"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import { askConfirm } from "@pravyo/ui/dialogs";
import AlertBanner from "@/components/ui/AlertBanner";

async function call(method, body) {
  const response = await fetch("/api/school/sections", {
    method,
    cache: "no-store",
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Could not update sections.");
  return data;
}

/** The box a section's name is typed in. Adding keeps it open for the next one. */
function NameBox({ start = "", label, busy, keepOpen = false, onSave, onClose }) {
  const [name, setName] = useState(start);
  const submit = async (event) => {
    event.preventDefault();
    const next = name.trim();
    if (next && next !== start && !(await onSave(next))) return;
    if (keepOpen) setName("");
    else onClose();
  };
  return (
    <form onSubmit={submit} className="flex w-full items-center gap-2 sm:max-w-xs">
      <input autoFocus maxLength={40} value={name} onChange={(event) => setName(event.target.value)} aria-label={label} placeholder="A, B, Rose..." className="input min-w-0 flex-1" />
      <button type="submit" disabled={busy || !name.trim()} className="btn btn-primary">Save</button>
      <button type="button" onClick={onClose} className="btn-icon btn-ghost" aria-label="Close"><X size={16} /></button>
    </form>
  );
}

/** One grade with its sections. `onAdd` and `onRename` answer true once saved. */
export function GradeSections({ grade, sections, counts = {}, busy = false, onAdd, onRename, onDelete }) {
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState("");
  return (
    <li className="space-y-2 px-4 py-2">
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 className="text-base">{grade}</h2>
        {!adding && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAdding(true)}>
            <Plus size={14} aria-hidden /> Add section
          </button>
        )}
      </div>
      {adding && <NameBox label={`New section for ${grade}`} busy={busy} keepOpen onSave={onAdd} onClose={() => setAdding(false)} />}
      {sections.length > 0 && (
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0 pb-2">
          {sections.map((name) => (renaming === name ? (
            <li key={name} className="w-full">
              <NameBox start={name} label={`New name for ${grade} section ${name}`} busy={busy} onSave={(to) => onRename(name, to)} onClose={() => setRenaming("")} />
            </li>
          ) : (
            <li key={name} className="flex items-center gap-2 rounded-control border border-line-strong bg-surface pl-3 text-sm">
              <span className="font-semibold text-ink">{name}</span>
              {counts[name] > 0 && <span className="text-xs text-muted">{counts[name]} student{counts[name] === 1 ? "" : "s"}</span>}
              <OptionsMenu
                label={`Options for section ${name}`}
                title={`${grade}, section ${name}`}
                className="btn-icon btn-ghost"
                options={[
                  { label: "Rename", icon: Pencil, onSelect: () => setRenaming(name) },
                  { label: "Delete", icon: Trash2, danger: true, onSelect: () => onDelete(name) },
                ]}
              />
            </li>
          )))}
        </ul>
      )}
    </li>
  );
}

/**
 * Manage Sections — the one list every section dropdown in Pravyo and CAS
 * reads. Each change saves immediately; deleting asks first and says how many
 * current students will move to "No section". Published results keep the
 * section they were issued under.
 */
export default function SectionManager() {
  const [grades, setGrades] = useState([]);
  const [rows, setRows] = useState([]);
  const [counts, setCounts] = useState({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  const load = useCallback(() => call("GET")
    .then((data) => {
      setGrades(data.grades || []);
      setRows(data.sections || []);
      setCounts(Object.fromEntries((data.students || []).map((row) => [row.grade, row.counts || {}])));
    })
    .catch((error) => setNotice({ type: "error", title: "Sections could not be loaded", message: error.message }))
    .finally(() => setLoading(false)), []);

  useEffect(() => { load(); }, [load]);

  const run = async (method, body, success) => {
    setBusy(true);
    setNotice(null);
    try {
      const data = await call(method, body);
      setNotice({ type: "success", title: data.message || success });
      await load();
      return true;
    } catch (error) {
      setNotice({ type: "error", title: "Not saved", message: error.message });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const remove = async (grade, name) => {
    const students = counts[grade]?.[name] || 0;
    const sure = await askConfirm({
      title: `Delete section ${name} of ${grade}?`,
      message: students
        ? `${students} current student${students === 1 ? "" : "s"} will be moved to "No section". Published results keep this section in their history.`
        : "No current student is in this section. Published results keep it in their history.",
      confirmLabel: "Delete section",
      tone: "danger",
    });
    if (sure) await run("DELETE", { grade, name }, "Section deleted");
  };

  if (loading) return <p className="p-4 text-sm text-muted sm:p-5">Loading sections...</p>;

  return (
    <section className="max-w-3xl space-y-4">
      <h1 className="sr-only">Sections</h1>
      {notice && <AlertBanner type={notice.type} title={notice.title} message={notice.message} />}
      {grades.length > 0 && (
        <ul className="card m-0 list-none divide-y divide-line p-0">
          {grades.map((grade) => (
            <GradeSections
              key={grade}
              grade={grade}
              sections={rows.find((row) => row.grade === grade)?.sections || []}
              counts={counts[grade]}
              busy={busy}
              onAdd={(name) => run("POST", { grade, name }, "Section added")}
              onRename={(from, to) => run("PATCH", { grade, from, to }, "Section renamed")}
              onDelete={(name) => remove(grade, name)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
