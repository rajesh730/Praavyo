import Input from "@/components/ui/Input";
import { SELF_SIGNUP_GRADES, BACHELOR_YEARS } from "@pravyo/core/independentStudents";

export const EMPTY_DETAILS = { firstName: "", middleName: "", lastName: "", grade: "", parentPhone: "", phone: "", schoolName: "" };

/** Name and grade: the same fields at sign-up and in "My details". */
export function NameAndGradeFields({ form, onChange, disabled }) {
  const bachelor = form.grade === "Bachelor" || BACHELOR_YEARS.includes(form.grade);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="First name" name="firstName" value={form.firstName} onChange={onChange} required disabled={disabled} maxLength={60} autoComplete="given-name" />
        <Input label="Middle name (optional)" name="middleName" value={form.middleName} onChange={onChange} disabled={disabled} maxLength={60} autoComplete="additional-name" />
        <div className="sm:col-span-2">
          <Input label="Last name" name="lastName" value={form.lastName} onChange={onChange} required disabled={disabled} maxLength={60} autoComplete="family-name" />
        </div>
      </div>
      <div>
        <label htmlFor="grade" className="label">Grade</label>
        <select id="grade" name="grade" className="input" value={bachelor ? "Bachelor" : form.grade} onChange={onChange} required disabled={disabled}>
          <option value="">Choose your grade</option>
          {SELF_SIGNUP_GRADES.filter((grade) => !BACHELOR_YEARS.includes(grade)).map((grade) => <option key={grade} value={grade}>{grade}</option>)}
          <option value="Bachelor">Bachelor</option>
        </select>
      </div>
      {bachelor && <div>
        <label htmlFor="bachelor-year" className="label">Bachelor year</label>
        <select id="bachelor-year" name="grade" className="input" value={BACHELOR_YEARS.includes(form.grade) ? form.grade : ""} onChange={onChange} required disabled={disabled}>
          <option value="">Choose your year</option>
          {BACHELOR_YEARS.map((year) => <option key={year} value={year}>{year.replace("Bachelor - ", "")}</option>)}
        </select>
      </div>}
    </>
  );
}

export function OptionalFields({ form, onChange, disabled }) {
  return (
    <>
      <div>
        <Input label="Parent's phone number (optional)" name="parentPhone" type="tel" value={form.parentPhone} onChange={onChange} disabled={disabled} maxLength={20} autoComplete="off" aria-describedby="parent-phone-hint" />
        <p id="parent-phone-hint" className="mt-1 text-xs text-muted">Organisers use it to reach your parent.</p>
      </div>
      <Input label="School name (optional)" name="schoolName" value={form.schoolName} onChange={onChange} disabled={disabled} maxLength={160} autoComplete="organization" />
      <Input label="Your phone number (optional)" name="phone" type="tel" value={form.phone} onChange={onChange} disabled={disabled} maxLength={20} autoComplete="tel" />
    </>
  );
}
