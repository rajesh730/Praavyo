"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import AlertBanner from "@/components/ui/AlertBanner";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { subjectsNeedingCreditHours } from "@pravyo/cas/lib/assessment/casResultSheet";
import { subjectsWithoutCreditHours } from "@pravyo/core/casGrading";
import { defaultSubjectSplit } from "@pravyo/core/internalMarkScheme";
import { useRememberedState } from "@pravyo/ui/rememberedState";

const EMPTY_FORM = {
  id: "", titleEn: "", titleNe: "", code: "", creditHours: "", countsInGpa: true,
  examined: true, internalExamined: true, kind: "COMPULSORY", optionalGroup: "", sections: [],
  // marks: the full marks the subject uses now. split: what is typed in the
  // form (undefined = left alone, null = back to the default).
  marks: null, split: undefined,
};

const number = (text) => (String(text ?? "").trim() === "" ? NaN : Number(text));
const plain = (value) => String(Math.round(value * 100) / 100);
const splitText = (marks) => ({
  full: plain(marks.theoryFullMarks + marks.internalFullMarks),
  theory: plain(marks.theoryFullMarks),
  internal: plain(marks.internalFullMarks),
});

/** The full, theory and practical marks shown in the form, and whether they are the default. */
function formSplit(form, grade) {
  if (form.split) return { ...form.split, isDefault: false };
  if (form.split === undefined && form.marks?.custom) return { ...splitText(form.marks), isDefault: false };
  const start = defaultSubjectSplit({ grade: grade.grade, titleEn: form.titleEn, titleNe: form.titleNe });
  return { ...splitText(start || grade.defaultMarks), isDefault: true };
}

/** Full = theory + practical: typing one fills in the other. */
function typeSplit(current, field, text) {
  const next = { full: current.full, theory: current.theory, internal: current.internal, [field]: text };
  const other = field === "internal" ? "theory" : "internal";
  const rest = number(next.full) - number(field === "internal" ? next.internal : next.theory);
  next[other] = rest >= 0 ? plain(rest) : "";
  return next;
}

function splitProblem({ full, theory, internal }) {
  const values = [full, theory, internal].map(number);
  if (values.some((value) => !(value >= 0))) return "Fill in the full, theory and practical marks. Theory and practical cannot be more than the full marks.";
  if (!(values[0] > 0) || values[0] > 1000) return "Full marks must be between 1 and 1000.";
  return plain(values[1] + values[2]) === plain(values[0]) ? "" : "Theory and practical marks must add up to the full marks.";
}

// The exam switches of a subject; both off = a subject with no exam. CAS
// exists only up to Grade 5.
const USES = [
  { field: "examined", label: "CAS exam", hint: "Examined in CAS — CAS assessment and CAS result", casOnly: true },
  { field: "internalExamined", label: "Internal exam", hint: "Examined in the school's internal written exam — marks and terminal result" },
];
const usesFor = (grade) => USES.filter((use) => !use.casOnly || grade?.cas);

/** Ids of the subjects that hold back a result until their credit hours are added. */
export function creditHoursToAdd({ grade, cas, subjects }) {
  return new Set([
    ...subjectsNeedingCreditHours(cas ? subjects.filter((subject) => subject.examined) : [], grade),
    ...subjectsWithoutCreditHours(subjects.filter((subject) => subject.internalExamined)),
  ].map((subject) => subject.id));
}

async function api(url, method = "GET", body) {
  const response = await fetch(url, {
    method,
    cache: "no-store",
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Request failed");
  return data;
}

/** An on/off switch; the label stays visible so "On"/"Off" is never a guess. */
function Switch({ checked, onChange, disabled, label, showState = false }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 disabled:cursor-wait disabled:opacity-60"
    >
      <span aria-hidden className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${checked ? "bg-brand" : "bg-line-strong"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-surface shadow-sm transition-all ${checked ? "left-[22px]" : "left-0.5"}`} />
      </span>
      {showState && <span className={`text-xs font-semibold ${checked ? "text-brand" : "text-muted"}`}>{checked ? "On" : "Off"}</span>}
    </button>
  );
}

/** A subject in the list, with its credit hours or a way to add them. */
export function SubjectName({ subject, needsHours, onEdit }) {
  const hours = !subject.countsInGpa ? "Not counted in GPA" : subject.creditHours ? `${subject.creditHours} credit hours` : "";
  return (
    <>
      <div className="font-semibold text-ink">{subject.titleEn}</div>
      <div className="text-xs text-muted">{[subject.titleNe, subject.code, hours].filter(Boolean).join(" · ")}</div>
      {needsHours && <button type="button" className="mt-1 text-xs font-semibold text-warning underline" onClick={() => onEdit(subject)}>Add credit hours</button>}
    </>
  );
}

/** Credit hours weigh a subject in the GPA. An extra subject can be left out of it instead. */
export function CreditHoursField({ form, onChange, autoFocus = false }) {
  return (
    <div className="text-sm">
      <label className="block"><span className="mb-1 block font-medium text-ink">Credit hours (for the GPA)</span>
        <input className="input w-full" type="number" min={0.5} max={40} step="0.5" autoFocus={autoFocus} disabled={!form.countsInGpa} value={form.countsInGpa ? form.creditHours : ""} onChange={(e) => onChange({ creditHours: e.target.value })} /></label>
      <label className="mt-2 flex items-center gap-2"><input type="checkbox" checked={!form.countsInGpa} onChange={(e) => onChange({ countsInGpa: !e.target.checked })} /> Not counted in GPA</label>
    </div>
  );
}

/**
 * Manage Subjects — the school's single subject register for every grade.
 * Each subject has switches for the CAS exam (Nursery–Grade 5 only) and the
 * internal written exam, and may have neither (Music); CAS and the internal exam each show
 * only the subjects switched on for them. Optional subjects are assigned to
 * students by the school.
 */
export default function SubjectManager() {
  const [data, setData] = useState(null);
  const [grade, setGrade] = useRememberedState("subjects:grade", "");
  const [form, setForm] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  const [switching, setSwitching] = useState("");
  const [notice, setNotice] = useState(null);

  const load = useCallback(() => api("/api/school/subjects")
    .then((payload) => setData(payload.data))
    .catch((error) => setNotice({ type: "error", title: "Subjects could not be loaded", message: error.message })), []);

  useEffect(() => { load(); }, [load]);

  const grades = data?.grades || [];
  const current = grades.find((row) => row.grade === grade) || grades[0] || null;
  const subjects = useMemo(() => current?.subjects || [], [current]);
  const groups = useMemo(() => [...new Set(subjects.filter((s) => s.kind === "OPTIONAL").map((s) => s.optionalGroup))], [subjects]);
  const uses = usesFor(current);
  const needsHours = current ? creditHoursToAdd(current) : new Set();
  const edit = (subject) => setForm({ ...EMPTY_FORM, ...subject, creditHours: subject.creditHours ?? "" });
  const showMarks = Boolean(form?.internalExamined && current?.ownMarks);
  const split = showMarks ? formSplit(form, current) : null;

  // Flipping a switch in the table saves that subject straight away.
  const flip = async (subject, use, value) => {
    setSwitching(`${subject.id}:${use.field}`);
    setNotice(null);
    try {
      await api("/api/school/subjects", "PATCH", { ...subject, grade: current.grade, [use.field]: value });
      setNotice({ type: "success", title: `${subject.titleEn}: ${use.label} ${value ? "on" : "off"}` });
      await load();
    } catch (error) {
      setNotice({ type: "error", title: "Not saved", message: error.message });
    } finally {
      setSwitching("");
    }
  };

  const save = async (event) => {
    event.preventDefault();
    const { split: typed, marks: _marks, ...details } = form;
    const problem = showMarks && typed ? splitProblem(typed) : "";
    if (problem) {
      setNotice({ type: "error", title: "Not saved", message: problem });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const body = { ...details, grade: current.grade };
      // Sent only when the school changed them, so untouched subjects keep following the default.
      if (showMarks && typed !== undefined) {
        body.internalMarks = typed && { theoryFullMarks: number(typed.theory), internalFullMarks: number(typed.internal) };
      }
      const payload = form.id
        ? await api("/api/school/subjects", "PATCH", body)
        : await api("/api/school/subjects", "POST", body);
      setNotice({ type: "success", title: payload.message });
      setForm(null);
      await load();
    } catch (error) {
      setNotice({ type: "error", title: "Not saved", message: error.message });
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      const payload = await api("/api/school/subjects", "DELETE", { id: pendingDelete.id });
      setNotice({ type: "success", title: payload.message });
      setPendingDelete(null);
      await load();
    } catch (error) {
      setNotice({ type: "error", title: "Not deleted", message: error.message });
    } finally {
      setBusy(false);
    }
  };

  if (!data && !notice) return <p className="p-4 text-sm text-muted sm:p-5">Loading subjects...</p>;

  return (
    <section className="space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1>Subjects</h1>
        </div>
        {current && (
          <label className="flex items-center gap-2 text-sm text-muted">
            Grade
            <select className="input min-w-36" value={current.grade} onChange={(event) => { setGrade(event.target.value); setForm(null); }}>
              {grades.map((row) => <option key={row.grade} value={row.grade}>{row.grade}</option>)}
            </select>
          </label>
        )}
      </header>

      {notice && <AlertBanner type={notice.type} title={notice.title} message={notice.message} />}

      {current && (
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line p-4">
            <h2 className="font-semibold text-ink">{current.grade} · {subjects.length} subject{subjects.length === 1 ? "" : "s"}</h2>
            <button type="button" className="btn btn-primary btn-sm inline-flex items-center gap-1.5" onClick={() => setForm({ ...EMPTY_FORM })}>
              <Plus size={14} aria-hidden /> Add subject
            </button>
          </div>
          {subjects.length === 0 ? (
            <p className="p-4 text-sm text-muted">No subjects registered for {current.grade} yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="phone-rows w-full min-w-[760px] text-left text-sm">
                <thead className="bg-surface-2 text-xs text-muted">
                  <tr>
                    <th className="px-4 py-2">Subject</th>
                    {uses.map((use) => <th key={use.field} className="px-4 py-2" title={use.hint}>{use.label}</th>)}
                    <th className="px-4 py-2">Sections</th><th className="px-4 py-2">Teachers</th><th className="px-4 py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-line">
                  {subjects.map((subject) => (
                    <tr key={subject.id}>
                      <td data-cell="main" className="px-4 py-2.5">
                        <SubjectName subject={subject} needsHours={needsHours.has(subject.id)} onEdit={edit} />
                        {subject.kind === "OPTIONAL" && <span className="badge badge-warning mt-1 text-xs">Optional · {subject.optionalGroup}</span>}
                      </td>
                      {uses.map((use) => (
                        <td key={use.field} data-label={use.label} className="px-4 py-2.5">
                          <Switch
                            checked={Boolean(subject[use.field])}
                            onChange={(value) => flip(subject, use, value)}
                            disabled={Boolean(switching) || busy}
                            label={`${use.label} for ${subject.titleEn}`}
                            showState
                          />
                          {use.field === "internalExamined" && subject.internalExamined && subject.marks && (
                            <div className="mt-1 whitespace-nowrap text-xs text-muted">
                              {splitText(subject.marks).full} = TH {splitText(subject.marks).theory} + INT {splitText(subject.marks).internal}
                            </div>
                          )}
                        </td>
                      ))}
                      <td data-label="Sections" className="px-4 py-2.5 text-muted">{subject.sections.length ? subject.sections.join(", ") : "All sections"}</td>
                      <td data-label="Teachers" className="px-4 py-2.5 text-muted">{subject.teachers}</td>
                      <td data-cell="side" className="px-4 py-2.5 text-right">
                        <div className="inline-flex gap-1">
                          <button type="button" className="btn-icon btn-ghost" aria-label={`Edit ${subject.titleEn}`} onClick={() => edit(subject)}><Pencil size={16} /></button>
                          <button type="button" className="btn-icon btn-ghost text-danger" aria-label={`Delete ${subject.titleEn}`} onClick={() => setPendingDelete(subject)}><Trash2 size={16} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {form && current && (
        <form key={form.id || "new"} onSubmit={save} className="card space-y-4 p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-ink">{form.id ? `Edit ${form.titleEn}` : `Add subject to ${current.grade}`}</h2>
            <button type="button" className="btn-icon btn-ghost" aria-label="Close" onClick={() => setForm(null)}><X size={16} /></button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm"><span className="mb-1 block font-medium text-ink">Name (English) *</span>
              <input className="input w-full" required maxLength={120} value={form.titleEn} onChange={(e) => setForm({ ...form, titleEn: e.target.value })} placeholder="e.g. Our Surrounding" /></label>
            <label className="block text-sm"><span className="mb-1 block font-medium text-ink">Name (Nepali)</span>
              <input className="input w-full" maxLength={120} value={form.titleNe} onChange={(e) => setForm({ ...form, titleNe: e.target.value })} placeholder="e.g. हाम्रो सेरोफेरो" /></label>
            {!form.id && (
              <label className="block text-sm"><span className="mb-1 block font-medium text-ink">Code</span>
                <input className="input w-full" maxLength={20} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="Leave blank to create one" /></label>
            )}
            <CreditHoursField form={form} autoFocus={needsHours.has(form.id)} onChange={(change) => setForm({ ...form, ...change })} />
          </div>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-ink">Exams</legend>
            {uses.map((use) => (
              <div key={use.field} className="flex items-center gap-3 text-sm">
                <Switch checked={Boolean(form[use.field])} onChange={(value) => setForm({ ...form, [use.field]: value })} label={use.hint} showState />
                <span className="text-ink">{use.hint}</span>
              </div>
            ))}
          </fieldset>

          {split && (
            <fieldset className="space-y-2">
              <legend className="text-sm font-medium text-ink">Internal exam marks</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {[["full", "Full marks"], ["theory", "Theory / written (TH)"], ["internal", "Practical / internal (INT)"]].map(([field, label]) => (
                  <label key={field} className="block text-sm"><span className="mb-1 block text-muted">{label}</span>
                    <input
                      className="input w-full" type="number" inputMode="decimal" min={field === "full" ? 1 : 0} max={1000} step="any"
                      value={split[field]}
                      onChange={(e) => setForm({ ...form, split: typeSplit(split, field, e.target.value) })}
                    /></label>
                ))}
              </div>
              {split.isDefault
                ? <p className="text-xs text-muted">These are the default marks. Change them only if this subject is different.</p>
                : splitProblem(split)
                  ? <p className="text-xs text-danger">{splitProblem(split)}</p>
                  : <button type="button" className="text-xs font-semibold text-brand" onClick={() => setForm({ ...form, split: null })}>Use the default marks</button>}
            </fieldset>
          )}

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-ink">Type</legend>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="flex items-center gap-2"><input type="radio" name="kind" checked={form.kind === "COMPULSORY"} onChange={() => setForm({ ...form, kind: "COMPULSORY" })} /> Compulsory</label>
              <label className="flex items-center gap-2"><input type="radio" name="kind" checked={form.kind === "OPTIONAL"} onChange={() => setForm({ ...form, kind: "OPTIONAL" })} /> Optional</label>
            </div>
            {form.kind === "OPTIONAL" && (
              <label className="block text-sm"><span className="mb-1 block text-muted">Optional group — students get one subject from each group</span>
                <input className="input w-full sm:w-72" list="optional-groups" maxLength={60} value={form.optionalGroup} onChange={(e) => setForm({ ...form, optionalGroup: e.target.value })} placeholder="e.g. Optional I" />
                <datalist id="optional-groups">{groups.map((group) => <option key={group} value={group} />)}</datalist>
              </label>
            )}
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-ink">Sections</legend>
            {current.sections.length === 0 ? (
              <p className="text-sm text-muted">{current.grade} has no sections, so every student of the grade takes it.</p>
            ) : (
              <div className="flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2"><input type="checkbox" checked={form.sections.length === 0} onChange={() => setForm({ ...form, sections: [] })} /> All sections</label>
                {current.sections.map((name) => (
                  <label key={name} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={form.sections.includes(name)}
                      onChange={(e) => setForm({ ...form, sections: e.target.checked ? [...form.sections, name] : form.sections.filter((s) => s !== name) })}
                    /> Section {name}
                  </label>
                ))}
              </div>
            )}
          </fieldset>

          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <button type="button" className="btn btn-secondary" onClick={() => setForm(null)}>Cancel</button>
            <button type="submit" disabled={busy} className="btn btn-primary">{busy ? "Saving..." : form.id ? "Save subject" : "Add subject"}</button>
          </div>
        </form>
      )}

      {current && groups.length > 0 && <OptionalAssignments grade={current.grade} sections={current.sections} onSaved={load} />}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={pendingDelete ? `Delete ${pendingDelete.titleEn} from ${pendingDelete.grade}?` : ""}
        message={pendingDelete
          ? `${pendingDelete.teachers ? `${pendingDelete.teachers} teacher assignment${pendingDelete.teachers === 1 ? "" : "s"} and any exam mark-entry access for it will be removed. ` : ""}${pendingDelete.students ? `${pendingDelete.students} student${pendingDelete.students === 1 ? " loses" : "s lose"} it as an optional subject. ` : ""}Marks already recorded and published results are kept.`
          : ""}
        confirmLabel="Delete subject"
        busy={busy}
        onConfirm={confirmDelete}
        onClose={() => !busy && setPendingDelete(null)}
      />
    </section>
  );
}

/** The school assigns each student one subject per optional group. */
function OptionalAssignments({ grade, sections, onSaved }) {
  const [section, setSection] = useRememberedState(`subjects:${grade}:section`, "");
  const [payload, setPayload] = useState(null);
  const [draft, setDraft] = useState({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    const params = new URLSearchParams({ grade, ...(section ? { section } : {}) });
    api(`/api/school/subjects/choices?${params}`)
      .then((result) => {
        setPayload(result.data);
        setDraft(Object.fromEntries(result.data.students.map((student) => [student.id, student.choices])));
      })
      .catch((error) => setNotice({ type: "error", title: "Could not load students", message: error.message }));
  }, [grade, section]);

  const pick = (student, group, subjectId) => {
    const groupIds = new Set(group.subjects.map((s) => s.id));
    setDraft((current) => {
      const rest = (current[student.id] || []).filter((id) => !groupIds.has(id));
      return { ...current, [student.id]: subjectId ? [...rest, subjectId] : rest };
    });
  };

  const save = async () => {
    setSaving(true);
    setNotice(null);
    try {
      const result = await api("/api/school/subjects/choices", "PUT", {
        grade,
        assignments: payload.students.map((student) => ({ student: student.id, subjects: draft[student.id] || [] })),
      });
      setNotice({ type: "success", title: result.message });
      onSaved?.();
    } catch (error) {
      setNotice({ type: "error", title: "Not saved", message: error.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold text-ink">Optional subjects for students</h2>
          <p className="mt-1 text-sm text-muted">Choose which optional subject each student takes. Results count only the subjects a student takes.</p>
        </div>
        {sections.length > 0 && (
          <select className="input sm:w-48" value={section} onChange={(e) => setSection(e.target.value)} aria-label="Filter by section">
            <option value="">All sections</option>
            {sections.map((name) => <option key={name} value={name}>Section {name}</option>)}
          </select>
        )}
      </div>
      {notice && <div className="p-4 pb-0"><AlertBanner type={notice.type} title={notice.title} message={notice.message} /></div>}
      {!payload ? <p className="p-4 text-sm text-muted">Loading students...</p> : payload.students.length === 0 ? (
        <p className="p-4 text-sm text-muted">No current students in {grade}{section ? ` section ${section}` : ""}.</p>
      ) : (
        <>
          <div className="max-h-[28rem] overflow-auto">
            <table className="phone-rows w-full min-w-[560px] text-left text-sm">
              <thead className="sticky top-0 bg-surface-2 text-xs text-muted">
                <tr><th className="px-4 py-2">Roll</th><th className="px-4 py-2">Student</th>{payload.groups.map((group) => <th key={group.group} className="px-4 py-2">{group.group}</th>)}</tr>
              </thead>
              <tbody className="divide-line">
                {payload.students.map((student) => (
                  <tr key={student.id}>
                    <td data-cell="side" className="px-4 py-2 text-muted"><span className="md:hidden">Roll </span>{student.rollNumber || "—"}</td>
                    <td data-cell="main" className="px-4 py-2 font-medium text-ink">{student.name}{student.section ? <span className="ml-1 text-xs text-muted">({student.section})</span> : null}</td>
                    {payload.groups.map((group) => {
                      const options = group.subjects.filter((s) => !s.sections.length || s.sections.includes(student.section));
                      const value = (draft[student.id] || []).find((id) => group.subjects.some((s) => s.id === id)) || "";
                      return (
                        <td key={group.group} data-label={group.group} className="px-4 py-2">
                          <select className="input w-full" value={value} onChange={(e) => pick(student, group, e.target.value)} aria-label={`${group.group} for ${student.name}`}>
                            <option value="">Not assigned</option>
                            {options.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
                          </select>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end border-t border-line p-4">
            <button type="button" disabled={saving} onClick={save} className="btn btn-primary">{saving ? "Saving..." : "Save optional subjects"}</button>
          </div>
        </>
      )}
    </div>
  );
}
