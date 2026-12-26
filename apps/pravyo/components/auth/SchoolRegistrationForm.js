"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import AuthShell from "@/components/auth/AuthShell";
import AlertBanner from "@/components/ui/AlertBanner";
import { DistrictSelect, ProvinceSelect } from "@/components/location/NepalLocationFields";
import { readJson } from "@/lib/client/readJson";
import { provinceOfDistrict } from "@/lib/location/nepalLocations";
import { EMAIL_LANGUAGES } from "@/lib/schools/emailLanguage";
import { EMPTY_REGISTRATION, REGISTRATION_STEPS, registrationPayload, registrationProblems } from "@/lib/schools/schoolRegistration";

function Field({ name, label, optional = false, problem, hint, wide = false, children }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <label htmlFor={`school-${name}`} className="label">
        {label} {optional && <span className="font-normal text-muted">(optional)</span>}
      </label>
      {children}
      {problem
        ? <p id={`school-${name}-problem`} role="alert" className="mt-1 text-sm text-danger">{problem}</p>
        : hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
    </div>
  );
}

/** The questions of one step. `set(patch)` changes the answers. */
export function RegistrationStep({ step, form, set, problems, disabled = false }) {
  const box = (name) => ({ id: `school-${name}`, className: `input w-full ${problems[name] ? "input-invalid" : ""}`, disabled });
  const input = (name, props = {}) => (
    <input type="text" {...box(name)} value={form[name]} onChange={(event) => set({ [name]: event.target.value })}
      aria-invalid={Boolean(problems[name])} aria-describedby={problems[name] ? `school-${name}-problem` : undefined} {...props} />
  );
  const field = (name, label, props = {}, about = {}) => <Field name={name} label={label} problem={problems[name]} {...about}>{input(name, props)}</Field>;

  if (step === 0) {
    return (
      <>
        {field("schoolName", "School name", { autoComplete: "organization" }, { wide: true })}
        {field("iemisNumber", "IEMIS number", { autoComplete: "off", autoCapitalize: "characters", spellCheck: false }, { hint: "The number the government gave your school." })}
        <Field name="establishedYear" label="Established year" problem={problems.establishedYear}>
          <div className="grid grid-cols-[5.5rem_1fr] gap-2">
            <select className="input" aria-label="Calendar of the year" value={form.establishedYearCalendar} disabled={disabled} onChange={(event) => set({ establishedYearCalendar: event.target.value })}>
              <option value="AD">AD</option>
              <option value="BS">BS</option>
            </select>
            {input("establishedYear", { inputMode: "numeric", maxLength: 4, placeholder: form.establishedYearCalendar === "BS" ? "2057" : "2000" })}
          </div>
        </Field>
        {field("schoolPhone", "School phone", { type: "tel", autoComplete: "tel" })}
        {field("schoolEmail", "School email", { type: "email", autoComplete: "email", autoCapitalize: "none", spellCheck: false }, { hint: "You sign in with this email." })}
        <Field name="maxGrade" label="Highest grade">
          <select {...box("maxGrade")} value={form.maxGrade} onChange={(event) => set({ maxGrade: Number(event.target.value) })}>
            {[5, 6, 7, 8, 9, 10].map((grade) => <option key={grade} value={grade}>Grade {grade}</option>)}
          </select>
        </Field>
        <Field name="emailLanguage" label="Language of our emails">
          <select {...box("emailLanguage")} value={form.emailLanguage} onChange={(event) => set({ emailLanguage: event.target.value })}>
            {EMAIL_LANGUAGES.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
          </select>
        </Field>
        {field("website", "Website", { type: "url", placeholder: "https://" }, { optional: true, wide: true })}
      </>
    );
  }
  if (step === 1) {
    return (
      <>
        <Field name="province" label="Province" problem={problems.province}>
          <ProvinceSelect {...box("province")} value={form.province}
            onChange={(province) => set({ province, district: provinceOfDistrict(form.district) === province ? form.district : "" })} />
        </Field>
        <Field name="district" label="District" problem={problems.district}>
          <DistrictSelect {...box("district")} province={form.province} value={form.district}
            onChange={(district) => set({ district, province: district ? provinceOfDistrict(district) : form.province })} />
        </Field>
        {field("municipality", "Municipality", {})}
        <Field name="ward" label="Ward" problem={problems.ward}>
          <select {...box("ward")} value={form.ward} onChange={(event) => set({ ward: event.target.value })}>
            <option value="">Choose ward</option>
            {Array.from({ length: 35 }, (_, index) => <option key={index + 1} value={index + 1}>Ward {index + 1}</option>)}
          </select>
        </Field>
        {field("tole", "Area or tole", {}, { optional: true })}
        {field("streetAddress", "Street", { autoComplete: "street-address" }, { optional: true })}
        {field("postalCode", "Postal code", { inputMode: "numeric" }, { optional: true })}
      </>
    );
  }
  if (step === 2) {
    return (
      <>
        {field("principalName", "Principal's name", { autoComplete: "off" })}
        {field("principalPhone", "Principal's phone", { type: "tel", autoComplete: "off" })}
      </>
    );
  }
  return (
    <>
      <p className="m-0 rounded-card bg-surface-2 p-3 text-sm sm:col-span-2">
        <span className="text-muted">You will sign in with</span> <strong className="break-all">{form.schoolEmail}</strong>
      </p>
      {field("password", "Password", { type: "password", autoComplete: "new-password" }, { hint: "At least 8 characters, with a letter and a number." })}
      {field("confirmPassword", "Password again", { type: "password", autoComplete: "new-password" })}
    </>
  );
}

/** Praavyo checks every school first, so say what happens next. */
export function SchoolRegistered({ email }) {
  return (
    <AuthShell title="Your school is registered">
      <div className="text-center" role="status">
        <CircleCheck size={48} className="mx-auto text-success" aria-hidden />
        <p className="mt-3 text-sm text-body">Praavyo checks every new school. We email <strong className="break-all">{email}</strong> when you can sign in.</p>
        <Link href="/" className="btn btn-primary mt-4 w-full">Done</Link>
      </div>
    </AuthShell>
  );
}

/** A school signs up in four short steps. */
export default function SchoolRegistrationForm() {
  const [form, setForm] = useState(EMPTY_REGISTRATION);
  const [step, setStep] = useState(0);
  const [problems, setProblems] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const topRef = useRef(null);

  const set = (patch) => {
    setForm((current) => ({ ...current, ...patch }));
    setProblems((current) => ({ ...current, ...Object.fromEntries(Object.keys(patch).map((name) => [name, undefined])) }));
  };
  const goTo = (next) => {
    setProblems({});
    setError("");
    setStep(next);
    topRef.current?.scrollIntoView({ block: "start" });
  };

  const forward = async (event) => {
    event.preventDefault();
    if (saving) return;
    const found = registrationProblems(step, form);
    const [first] = Object.keys(found);
    if (first) {
      setProblems(found);
      document.getElementById(`school-${first}`)?.focus();
      return;
    }
    if (step < REGISTRATION_STEPS.length - 1) {
      goTo(step + 1);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(registrationPayload(form)),
      });
      const payload = await readJson(response);
      if (!response.ok) throw new Error(payload.message || "The school could not be registered. Please try again.");
      setDone(true);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setSaving(false);
    }
  };

  if (done) return <SchoolRegistered email={form.schoolEmail.trim()} />;

  return (
    <AuthShell
      wide
      title="Register your school"
      footer={
        <div className="text-center text-sm text-muted">
          <p>Already registered? <Link href="/login?as=school" className="font-semibold text-brand hover:underline">Sign in</Link></p>
          <p className="mt-2"><Link href="/register" className="font-semibold text-brand hover:underline">← Not a school? Choose again</Link></p>
        </div>
      }
    >
      <form ref={topRef} onSubmit={forward} noValidate className="scroll-mt-6">
        <ol className="steps mb-5" aria-label="Steps">
          {REGISTRATION_STEPS.map((name, index) => (
            <li key={name} className={index === step ? "is-now" : index < step ? "is-done" : ""} aria-current={index === step ? "step" : undefined}>
              {name}
            </li>
          ))}
        </ol>
        <div className="grid gap-4 sm:grid-cols-2">
          <RegistrationStep step={step} form={form} set={set} problems={problems} disabled={saving} />
        </div>
        {error && <div className="mt-4"><AlertBanner type="error" message={error} /></div>}
        <div className="mt-5 flex gap-2">
          {step > 0 && <button type="button" className="btn btn-secondary flex-1 sm:flex-none" onClick={() => goTo(step - 1)} disabled={saving}>Back</button>}
          <button type="submit" className="btn btn-primary flex-1 sm:ml-auto sm:flex-none" disabled={saving}>
            {saving ? "Registering…" : step === REGISTRATION_STEPS.length - 1 ? "Register school" : "Next"}
          </button>
        </div>
      </form>
    </AuthShell>
  );
}
