"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CircleCheck, UserPlus } from "lucide-react";
import DatePickerField from "@pravyo/cas/components/ui/DatePickerField";
import { dateOfIso, isoOfDate } from "@pravyo/cas/components/ui/NepaliCalendar";
import { formatDate } from "@/lib/shared/nepaliDate";

const STEPS = ["Student", "Class", "Parent", "Check"];
const GENDERS = [["MALE", "Male"], ["FEMALE", "Female"], ["OTHER", "Other"]];
const RELATIONSHIPS = [["FATHER", "Father"], ["MOTHER", "Mother"], ["GUARDIAN", "Guardian"], ["UNCLE", "Uncle"], ["AUNT", "Aunt"], ["SIBLING", "Sibling"]];
const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const labelOf = (list, value) => list.find(([key]) => key === value)?.[1] || "";

/**
 * Adding one student in three short steps and a check before saving. The
 * parent component owns the form, the saved draft and the request.
 */
export default function StudentRegistrationSteps({
  form, onChange, grades, sections, calendar, saving, step, onStep, onSubmit, registered, onAddAnother, listHref,
  submitLabel = "Register student", savingLabel = "Registering…",
}) {
  const [problems, setProblems] = useState({});
  const topRef = useRef(null);
  const set = (field, value) => {
    onChange({ ...form, [field]: value, ...(field === "grade" ? { section: "" } : {}) });
    setProblems((current) => ({ ...current, [field]: undefined }));
  };

  function problemsIn(index) {
    const found = {};
    if (index === 0 && !form.fullName.trim()) found.fullName = "Write the student's name.";
    if (index === 1) {
      if (!form.grade) found.grade = "Choose a grade.";
      if (sections.length && !form.section) found.section = "Choose a section.";
      if (!form.rollNumber.trim()) found.rollNumber = "Write the roll number.";
      if (!form.registrationNumber.trim()) found.registrationNumber = "Write the school's registration number.";
      if (!form.iemisNumber.trim()) found.iemisNumber = "Write the student's IEMIS number.";
    }
    return found;
  }

  function goTo(next) {
    onStep(next);
    topRef.current?.scrollIntoView({ block: "start" });
  }

  function forward(event) {
    event.preventDefault();
    if (saving) return;
    // The last step checks every earlier one, in case a draft was half filled.
    for (let index = 0; index <= Math.min(step, 2); index += 1) {
      const found = problemsIn(index);
      const first = Object.keys(found)[0];
      if (first) {
        setProblems(found);
        if (index !== step) onStep(index);
        setTimeout(() => document.getElementById(`student-${first}`)?.focus(), 0);
        return;
      }
    }
    if (step === 3) onSubmit();
    else goTo(step + 1);
  }

  if (registered) {
    return (
      <div className="py-4 text-center" role="status">
        <CircleCheck size={48} className="mx-auto text-success" aria-hidden />
        <h2 className="mt-3">{registered.name} is {registered.connected ? "connected" : "registered"}</h2>
        <p className="mt-1 text-sm text-muted">
          {registered.connected
            ? "They sign in with their own email and password. The IEMIS number works too."
            : "Give the student these details to sign in. They change the password themselves."}
        </p>
        <dl className="mx-auto mt-4 max-w-sm divide-y divide-line rounded-card border border-line text-left">
          {[["IEMIS number", registered.iemis || "Not added"], ["Password", registered.connected ? "The student's own" : registered.password]].map(([name, value]) => (
            <div key={name} className="flex items-center justify-between gap-3 px-4 py-3">
              <dt className="text-sm text-muted">{name}</dt>
              <dd className="m-0 break-all text-base font-semibold text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mx-auto mt-5 flex max-w-sm flex-col gap-2">
          <button type="button" className="btn btn-primary" onClick={onAddAnother}>
            <UserPlus aria-hidden /> Add another student
          </button>
          <a href={listHref} className="btn btn-secondary">See all students</a>
        </div>
      </div>
    );
  }

  const field = (name) => ({
    id: `student-${name}`,
    value: form[name],
    onChange: (event) => set(name, event.target.value),
    "aria-invalid": Boolean(problems[name]),
    "aria-describedby": problems[name] ? `student-${name}-problem` : undefined,
    className: `input w-full ${problems[name] ? "input-invalid" : ""}`,
  });

  return (
    <form onSubmit={forward} noValidate ref={topRef} className="scroll-mt-24">
      <ol className="steps mb-5" aria-label="Steps">
        {STEPS.map((name, index) => (
          <li key={name} className={index === step ? "is-now" : index < step ? "is-done" : ""} aria-current={index === step ? "step" : undefined}>
            {index + 1}. {name}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="fullName" label="Full name" problem={problems.fullName} wide>
            <input type="text" autoComplete="off" {...field("fullName")} />
          </Field>
          <Choice label="Gender" options={GENDERS} value={form.gender} onChange={(value) => set("gender", value)} />
          <Field name="dateOfBirth" label="Date of birth">
            <DatePickerField
              id="student-dateOfBirth"
              value={form.dateOfBirth}
              onChange={(value) => set("dateOfBirth", value)}
              calendar={calendar}
              max={isoOfDate(new Date())}
              yearsBack={30}
            />
          </Field>
          <Field name="address" label="Address" optional>
            <input type="text" autoComplete="off" {...field("address")} />
          </Field>
          <Field name="phone" label="Student's phone" optional>
            <input type="tel" autoComplete="off" {...field("phone")} />
          </Field>
          <Field name="bloodGroup" label="Blood group" optional>
            <select {...field("bloodGroup")}>
              <option value="">Not known</option>
              {BLOOD_GROUPS.map((group) => <option key={group} value={group}>{group}</option>)}
            </select>
          </Field>
        </div>
      )}

      {step === 1 && (
        <div className="grid grid-cols-2 gap-4">
          <Field name="grade" label="Grade" problem={problems.grade} half={sections.length > 0}>
            <select {...field("grade")}>
              <option value="">Choose</option>
              {grades.map((grade) => <option key={grade} value={grade}>{grade}</option>)}
            </select>
          </Field>
          {sections.length > 0 && (
            <Field name="section" label="Section" problem={problems.section} half>
              <select {...field("section")}>
                <option value="">Choose</option>
                {sections.map((section) => <option key={section} value={section}>{section}</option>)}
              </select>
            </Field>
          )}
          <Field name="rollNumber" label="Roll number" problem={problems.rollNumber}>
            <input type="text" inputMode="numeric" autoComplete="off" {...field("rollNumber")} />
          </Field>
          <Field name="registrationNumber" label="School registration number" problem={problems.registrationNumber}>
            <input type="text" maxLength={40} autoComplete="off" {...field("registrationNumber")} />
          </Field>
          <Field name="iemisNumber" label="Student IEMIS number" problem={problems.iemisNumber} hint="Given by the government. The student signs in with it.">
            <input
              type="text"
              maxLength={50}
              autoComplete="off"
              {...field("iemisNumber")}
              onChange={(event) => set("iemisNumber", event.target.value.toUpperCase())}
            />
          </Field>
        </div>
      )}

      {step === 2 && (
        <div className="grid gap-4 sm:grid-cols-2">
          <p className="text-sm text-muted sm:col-span-2">You can leave this empty and add the parent later.</p>
          <Field name="guardianRelationship" label="Relationship">
            <select {...field("guardianRelationship")}>
              {RELATIONSHIPS.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </Field>
          <Field name="parentName" label="Parent's full name">
            <input type="text" autoComplete="off" {...field("parentName")} />
          </Field>
          <Field name="parentContactNumber" label="Parent's phone">
            <input type="tel" autoComplete="off" {...field("parentContactNumber")} />
          </Field>
          <Field name="parentAlternativeContact" label="Another phone" optional>
            <input type="tel" autoComplete="off" {...field("parentAlternativeContact")} />
          </Field>
          <Field name="parentEmail" label="Parent's email" optional>
            <input type="email" autoComplete="off" {...field("parentEmail")} />
          </Field>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <Summary title="Student" onEdit={() => goTo(0)} rows={[
            ["Name", form.fullName],
            ["Gender", labelOf(GENDERS, form.gender)],
            ["Date of birth", form.dateOfBirth
              ? formatDate(dateOfIso(form.dateOfBirth), calendar)
              : <span className="text-danger">Not given. Today&apos;s date will be saved, so go back and add it if you can.</span>],
            ["Address", form.address], ["Phone", form.phone], ["Blood group", form.bloodGroup],
          ]} />
          <Summary title="Class" onEdit={() => goTo(1)} rows={[
            ["Grade", [form.grade, form.section].filter(Boolean).join(" · ")],
            ["Roll number", form.rollNumber], ["Registration no.", form.registrationNumber], ["IEMIS number", form.iemisNumber],
          ]} />
          <Summary title="Parent" onEdit={() => goTo(2)} rows={[
            ["Name", form.parentName && `${form.parentName} (${labelOf(RELATIONSHIPS, form.guardianRelationship)})`],
            ["Phone", [form.parentContactNumber, form.parentAlternativeContact].filter(Boolean).join(", ")], ["Email", form.parentEmail],
          ]} />
        </div>
      )}

      <div className="action-bar mt-6">
        {step > 0 && (
          <button type="button" className="btn btn-secondary" disabled={saving} onClick={() => goTo(step - 1)}>
            <ArrowLeft aria-hidden /> Back
          </button>
        )}
        <button type="submit" className="btn btn-primary flex-1 lg:ml-auto lg:flex-none" disabled={saving}>
          {step === 3 ? (saving ? savingLabel : submitLabel) : <>Next <ArrowRight aria-hidden /></>}
        </button>
      </div>
    </form>
  );
}

function Field({ name, label, optional = false, problem, hint, wide = false, half = false, children }) {
  return (
    <div className={half ? "" : wide ? "sm:col-span-2" : "max-sm:col-span-full"}>
      <label htmlFor={`student-${name}`} className="label">
        {label} {optional && <span className="font-normal text-muted">(optional)</span>}
      </label>
      {children}
      {problem
        ? <p id={`student-${name}-problem`} role="alert" className="mt-1 text-sm text-danger">{problem}</p>
        : hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
    </div>
  );
}

function Choice({ label, options, value, onChange }) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="label">{label}</legend>
      <div className="grid grid-cols-3 gap-2">
        {options.map(([key, name]) => (
          <button
            key={key}
            type="button"
            aria-pressed={value === key}
            onClick={() => onChange(value === key ? "" : key)}
            className={`btn ${value === key ? "btn-primary" : "btn-secondary"}`}
          >
            {name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Summary({ title, rows, onEdit }) {
  return (
    <section className="rounded-card border border-line">
      <header className="flex items-center justify-between border-b border-line py-1 pl-4 pr-1.5">
        <h3 className="text-base">{title}</h3>
        <button type="button" className="btn btn-ghost" onClick={onEdit} aria-label={`Change ${title.toLowerCase()} details`}>Change</button>
      </header>
      <dl className="m-0 divide-y divide-line px-4">
        {rows.map(([name, value]) => (
          <div key={name} className="flex gap-3 py-2.5 text-sm">
            <dt className="w-32 shrink-0 text-muted">{name}</dt>
            <dd className="m-0 min-w-0 break-words font-medium text-ink">{value || <span className="font-normal text-muted">Not given</span>}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
