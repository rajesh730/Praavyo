"use client";

import { useState } from "react";
import { ArrowLeft, GraduationCap, Presentation, Send } from "lucide-react";
import DatePickerField from "@pravyo/cas/components/ui/DatePickerField";
import AudiencePicker, { audiencePayload, audienceProblem } from "@/components/location/AudiencePicker";
import AlertBanner from "@/components/ui/AlertBanner";
import { buildGradeLabels } from "@/lib/academics/schoolGrades";
import { sendJson } from "@/lib/client/sendJson";
import useCalendarPreference from "@/lib/client/useCalendarPreference";

const AUDIENCES = [["STUDENTS", "Students", GraduationCap], ["TEACHERS", "Teachers", Presentation]];
const Optional = () => <span className="font-normal text-muted">(optional)</span>;

/**
 * A new training, or changes to one. `base`: the address trainings are saved
 * at. An organisation's training goes to Praavyo first; what Praavyo approved
 * stays as it is, so only its last day can still move.
 */
export default function TrainingForm({ base, organizer, initial, onCancel, onSaved }) {
  const { calendar } = useCalendarPreference();
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const onlyLastDay = organizer && Boolean(form.id) && form.approved;
  const set = (patch) => setForm((current) => ({ ...current, ...patch }));
  const toggleGrade = (grade) => set({ grades: form.grades.includes(grade) ? form.grades.filter((item) => item !== grade) : [...form.grades, grade] });

  async function save(event) {
    event.preventDefault();
    const problem = organizer && !onlyLastDay ? audienceProblem(form) : "";
    if (problem) return setError(problem);
    // Praavyo's own training is published at once, unless "Save as draft" was pressed.
    const publish = !form.id && event.nativeEvent?.submitter?.value !== "draft";
    setSaving(true);
    setError("");
    try {
      const { id, title, description, audience, grades, duration, registrationDeadline } = form;
      const body = { title, description, audience, grades, duration, registrationDeadline, ...(organizer && { targeting: audiencePayload(form) }) };
      const { data } = await sendJson(id ? "PATCH" : "POST", id ? `${base}/${id}` : base, id ? body : { ...body, publish });
      onSaved(data.training, { created: !id, schoolsNotified: data.schoolsNotified || 0 });
    } catch (failure) {
      setError(failure.message);
      setSaving(false);
    }
  }

  const toPraavyo = organizer && !onlyLastDay;
  return (
    <div className="space-y-3">
      <button type="button" onClick={onCancel} className="btn btn-ghost -ml-3"><ArrowLeft aria-hidden /> Trainings</button>
      <form onSubmit={save} className="card space-y-5 p-4 sm:p-5">
        <h2>{onlyLastDay ? "Change the last day" : form.id ? "Edit training" : "New training"}</h2>
        {onlyLastDay ? <p className="text-sm text-muted">Schools already see this training, so only its last day can change.</p> : (
          <>
            <div>
              <label htmlFor="training-title" className="label">Name</label>
              <input id="training-title" className="input w-full" required minLength={2} maxLength={160} value={form.title} onChange={(event) => set({ title: event.target.value })} placeholder="Example: Canva 5-Day Training" autoFocus />
            </div>
            <div>
              <label htmlFor="training-description" className="label">What it covers {!organizer && <Optional />}</label>
              <textarea id="training-description" className="input w-full" rows={4} required={organizer} minLength={organizer ? 10 : undefined} maxLength={3000} value={form.description} onChange={(event) => set({ description: event.target.value })} placeholder="Topics, and what to bring" />
            </div>
            <fieldset className="min-w-0">
              <legend className="label">Who is it for?</legend>
              <div className="grid grid-cols-2 gap-2">
                {AUDIENCES.map(([value, name, Icon]) => (
                  <label key={value} className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-card border px-3 ${form.audience === value ? "border-brand bg-brand-soft" : "border-line-strong hover:border-brand-line"}`}>
                    <input type="radio" name="training-audience" checked={form.audience === value} onChange={() => set({ audience: value })} />
                    <Icon className="text-brand-strong max-sm:hidden" aria-hidden />
                    <span className="font-semibold text-ink">{name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            {form.audience === "STUDENTS" && (
              <fieldset className="min-w-0">
                <legend className="label">Grades</legend>
                <div className="flex flex-wrap gap-1.5">
                  {["", ...buildGradeLabels()].map((grade) => {
                    const on = grade ? form.grades.includes(grade) : form.grades.length === 0;
                    return (
                      <button key={grade || "all"} type="button" aria-pressed={on} onClick={() => (grade ? toggleGrade(grade) : set({ grades: [] }))} className={`btn btn-sm rounded-full border ${on ? "border-brand bg-brand-soft text-brand-strong" : "border-line-strong bg-surface text-body"}`}>
                        {grade || "All grades"}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}
            {organizer && <AudiencePicker value={form} onChange={set} />}
          </>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          {!onlyLastDay && (
            <div>
              <label htmlFor="training-duration" className="label">How long <span className="font-normal text-muted">(printed on the certificate)</span></label>
              <input id="training-duration" className="input w-full" maxLength={60} value={form.duration} onChange={(event) => set({ duration: event.target.value })} placeholder="Example: 5 days" />
            </div>
          )}
          <div>
            <label htmlFor="training-deadline" className="label">Last day to register <Optional /></label>
            <DatePickerField id="training-deadline" value={form.registrationDeadline} onChange={(registrationDeadline) => set({ registrationDeadline })} calendar={calendar} placeholder="Open until you close it" />
          </div>
        </div>
        {error && <AlertBanner type="error" title="Not saved" message={error} />}
        <div className="flex flex-wrap gap-2 max-sm:[&>.btn]:flex-1">
          <button type="submit" value="publish" disabled={saving} className="btn btn-primary max-sm:basis-full">
            {saving ? "Saving…" : toPraavyo ? <><Send aria-hidden /> Send for approval</> : form.id ? "Save changes" : <><Send aria-hidden /> Publish to schools</>}
          </button>
          {!form.id && !organizer && <button type="submit" value="draft" disabled={saving} className="btn btn-secondary">Save as draft</button>}
          <button type="button" onClick={onCancel} className="btn btn-ghost">Cancel</button>
        </div>
      </form>
    </div>
  );
}
