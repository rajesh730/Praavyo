import React, { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CredentialsCard } from "@/components/dashboard/TeacherDetailPanel";
import { ChevronDown, Download } from "lucide-react";
import DatePickerField from "@pravyo/cas/components/ui/DatePickerField";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import CSVUploader from "../shared/CSVUploader";
import {
  buildNormalizedRow,
  getRowValue,
  friendlyUploadError,
  buildFailedRowsCsv,
  downloadTextFile,
} from "@/lib/shared/bulkUpload";

const EMPTY_FORM = {
  fullName: "",
  username: "",
  email: "",
  password: "",
  phone: "",
  focusArea: "",
  qualification: "",
  gender: "",
  address: "",
  dateOfJoining: "",
  designation: "",
  employmentType: "FULL_TIME",
  experience: "",
  bloodGroup: "",
};

const EnhancedTeacherRegistration = ({ schoolId, onSuccess }) => {
  const searchParams = useSearchParams();
  const { calendar } = useCalendarPreference();
  const [activeTab, setActiveTab] = useState(searchParams?.get("mode") === "bulk" ? "bulk" : "single");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [bulkResult, setBulkResult] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  // Set when the email/username typed already belongs to a Pravyo teacher.
  const [existing, setExisting] = useState(null);
  // Shown once after registration: login details + a link to assign classes.
  const [created, setCreated] = useState(null);

  const set = (key) => (event) => setFormData((current) => ({ ...current, [key]: event.target.value }));

  const lookupEmail = async () => {
    const identifier = formData.email.trim();
    if (identifier.length < 3) { setExisting(null); return; }
    try {
      const response = await fetch(`/api/teachers/lookup?identifier=${encodeURIComponent(identifier)}`, { cache: "no-store" });
      const payload = await response.json().catch(() => ({}));
      setExisting(response.ok && payload.data?.exists ? payload.data : null);
    } catch {
      setExisting(null);
    }
  };

  const suggestUsername = async () => {
    if (formData.username.trim() || !formData.fullName.trim()) return;
    try {
      const response = await fetch(`/api/teachers/lookup?suggestFor=${encodeURIComponent(formData.fullName.trim())}`, { cache: "no-store" });
      const payload = await response.json().catch(() => ({}));
      if (response.ok && payload.data?.username) {
        setFormData((current) => (current.username.trim() ? current : { ...current, username: payload.data.username }));
      }
    } catch {
      /* a suggestion is optional */
    }
  };

  const submit = async (body) => {
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const response = await fetch("/api/teachers/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || "Registration failed");
      setCreated({
        teacherId: data.data?.teacherId,
        name: body.name || existing?.name,
        credentials: data.data?.credentials || null,
        message: data.message,
      });
      setFormData(EMPTY_FORM);
      setExisting(null);
      if (onSuccess) onSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const schoolFields = {
    designation: formData.designation,
    employmentType: formData.employmentType,
    dateOfJoining: formData.dateOfJoining,
  };

  const handleSubmit = () => {
    if (existing && !existing.statusHere) {
      submit({ mode: "existing", identifier: formData.email.trim(), ...schoolFields });
      return;
    }
    if (!formData.fullName.trim() || !formData.email.trim()) {
      setError("Enter the teacher's full name and email.");
      return;
    }
    if (formData.password && formData.password.length < 10) {
      setError("Password must contain at least 10 characters, or leave it blank to generate one.");
      return;
    }
    submit({
      mode: "new",
      name: formData.fullName,
      username: formData.username,
      email: formData.email,
      password: formData.password,
      phone: formData.phone,
      subject: formData.focusArea,
      qualification: formData.qualification,
      gender: formData.gender,
      address: formData.address,
      experience: formData.experience,
      bloodGroup: formData.bloodGroup,
      ...schoolFields,
    });
  };

  const scrollToTop = () => {
    if (typeof window === "undefined") return;
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleBulkUpload = async (parsedData) => {
    setLoading(true);
    setBulkResult(null);
    setError("");
    setSuccess("");

    try {
        // 1. Map + validate every row in the browser first, tolerating header
        //    differences and keeping the original CSV row for re-export.
        const valid = [];
        const invalid = [];

        parsedData.forEach((row, index) => {
            const rowNumber = index + 2; // +1 header line, +1 for 1-based
            const normalizedRow = buildNormalizedRow(row);
            const fullName = String(getRowValue(normalizedRow, ["fullname", "name"])).trim();
            const email = String(getRowValue(normalizedRow, ["email", "emailaddress"])).trim();
            const subject = String(getRowValue(normalizedRow, ["focusarea", "subject", "subjects", "area"])).trim();

            const missing = [];
            if (!fullName) missing.push("FullName");
            if (!email) missing.push("Email");

            if (missing.length > 0) {
                invalid.push({
                    name: fullName || "(no name)",
                    rowNumber,
                    reason: `Missing required value(s): ${missing.join(", ")}`,
                    row,
                });
                return;
            }

            valid.push({
                _row: row,
                _rowNumber: rowNumber,
                name: fullName,
                email,
                subject,
                phone: getRowValue(normalizedRow, ["phone", "phonenumber", "contact"]),
                qualification: getRowValue(normalizedRow, ["qualification", "qualifications"]),
                gender: getRowValue(normalizedRow, ["gender"]),
                address: getRowValue(normalizedRow, ["address"]),
                dateOfJoining: getRowValue(normalizedRow, ["dateofjoining", "joiningdate", "doj"]),
                designation: getRowValue(normalizedRow, ["designation", "role"]),
                experience: getRowValue(normalizedRow, ["experience", "yearsofexperience"]),
                bloodGroup: getRowValue(normalizedRow, ["bloodgroup", "blood"]),
                username: getRowValue(normalizedRow, ["username", "loginname"]),
            });
        });

        // 2. Nothing usable: explain why (empty file vs. header/cell problems).
        if (valid.length === 0) {
            if (invalid.length === 0) {
                throw new Error("Your file has no data rows. Add teachers below the header row and try again.");
            }
            setBulkResult({ success: [], failed: invalid });
            setError("No teachers could be uploaded. Your column headers may not match the template, or required cells (FullName, Email) are empty. Use \"Download Template\" and compare your headings.");
            scrollToTop();
            return;
        }

        // 3. Send only the valid rows.
        const teachers = valid.map(({ _row, _rowNumber, ...clean }) => clean);
        const response = await fetch("/api/teachers/bulk-register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ teachers, schoolId }),
        });

        let data = {};
        try { data = await response.json(); } catch { /* non-JSON error page */ }

        if (!response.ok) {
            throw new Error(friendlyUploadError(response.status, data.message, "teachers"));
        }

        const resultData = data.data || { success: [], failed: [] };

        // 4. Combine browser-side invalid rows with server-side failures.
        const serverFailed = (resultData.failed || []).map((f) => {
            const match = valid.find((v) => v.email === f.teacher?.email);
            return {
                name: f.teacher?.name || "Unknown",
                rowNumber: match?._rowNumber,
                reason: f.reason,
                row: match?._row,
            };
        });
        const failed = [...invalid, ...serverFailed];

        setBulkResult({ success: resultData.success || [], failed });
        const total = valid.length + invalid.length;
        setSuccess(`Processed ${total} row(s) — ${(resultData.success || []).length} added, ${failed.length} need attention.`);
        scrollToTop();
        if ((resultData.success || []).length > 0 && onSuccess) onSuccess();
    } catch (err) {
        setError(err.message || "Something went wrong during the upload. Please try again.");
        scrollToTop();
    } finally {
        setLoading(false);
    }
  };

  const downloadCredentials = () => {
    if (!bulkResult?.success?.length) return;
    const escapeCsv = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const rows = [["Name", "Username", "Email", "Password"], ...bulkResult.success.map((t) => [t.name, t.username, t.email, t.password])];
    downloadTextFile("teacher_logins.csv", rows.map((row) => row.map(escapeCsv).join(",")).join("\n"));
  };

  const downloadFailedRows = () => {
    if (!bulkResult?.failed?.length) return;
    downloadTextFile("teachers_failed_rows.csv", buildFailedRowsCsv(bulkResult.failed));
  };

  const downloadCsvTemplate = () => {
    const headers = [
        "FullName*",
        "Email*",
        "Username",
        "FocusArea",
        "Phone", 
        "Qualification", 
        "Gender", 
        "Address",
        "DateOfJoining",
        "Designation",
        "Experience",
        "BloodGroup"
    ];
    
    const csvContent = `${headers.join(",")}\n`;

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "teacher_registration_template.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  const canSave = !existing?.statusHere;
  const field = (key) => ({ id: `teacher-${key}`, value: formData[key], onChange: set(key), className: "input w-full" });
  const tabs = [["single", "One teacher"], ["bulk", "Many (CSV file)"]];

  return (
    <div className="card mx-auto max-w-3xl p-4 sm:p-5">
      <h1 className="mb-3">Add teacher</h1>
      <div className="tabs tabs-fill mb-5" role="tablist" aria-label="How to add">
        {tabs.map(([id, name]) => (
          <button key={id} type="button" role="tab" aria-selected={activeTab === id} onClick={() => setActiveTab(id)} className="tab">{name}</button>
        ))}
      </div>

      {error && <p role="alert" className="mb-4 rounded-control bg-danger-soft px-3 py-2.5 text-sm font-medium text-danger">{error}</p>}
      {success && <p role="status" className="mb-4 rounded-control bg-success-soft px-3 py-2.5 text-sm font-medium text-success">{success}</p>}

      {bulkResult && activeTab === "bulk" && (
        <div className="mb-4 space-y-4">
          {bulkResult.success.length > 0 && (
            <section className="rounded-card border border-success-line p-4">
              <h2 className="text-base">{bulkResult.success.length} added</h2>
              <p className="mt-1 text-sm text-muted">Passwords are shown only now. Download the logins and give them to each teacher.</p>
              <button type="button" onClick={downloadCredentials} className="btn btn-primary mt-3 max-sm:w-full"><Download aria-hidden /> Download logins</button>
              <ul className="m-0 mt-3 max-h-48 list-none divide-y divide-line overflow-y-auto p-0 text-sm">
                {bulkResult.success.map((teacher, index) => (
                  <li key={index} className="flex flex-wrap justify-between gap-x-3 py-2">
                    <span className="font-medium text-ink">{teacher.name}</span>
                    <span className="break-all text-muted">{teacher.username || teacher.email}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {bulkResult.failed.length > 0 && (
            <section className="rounded-card border border-danger-line p-4">
              <h2 className="text-base">{bulkResult.failed.length} not added</h2>
              <p className="mt-1 text-sm text-muted">Correct these rows in the downloaded file and upload it again. Teachers already added are skipped.</p>
              <button type="button" onClick={downloadFailedRows} className="btn btn-secondary mt-3 max-sm:w-full"><Download aria-hidden /> Download these rows</button>
              <ul className="m-0 mt-3 max-h-60 list-none divide-y divide-line overflow-y-auto p-0 text-sm">
                {bulkResult.failed.map((row, index) => (
                  <li key={index} className="py-2">
                    <span className="block font-medium text-ink">{row.rowNumber ? `Row ${row.rowNumber}: ` : ""}{row.name || "Unknown"}</span>
                    <span className="block break-words text-danger">{row.reason}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {activeTab === "single" && created && (
        <div className="space-y-4" role="status">
          <div>
            <h2>{created.message}</h2>
            <p className="mt-1 text-sm text-muted">Next, choose the grades and subjects {created.name || "this teacher"} teaches.</p>
          </div>
          {created.credentials && <CredentialsCard credentials={created.credentials} />}
          <div className="flex flex-col gap-2 sm:flex-row">
            {created.teacherId && (
              <Link href={`/school/dashboard?tab=teachers&teacher=${created.teacherId}`} className="btn btn-primary">Choose grades and subjects</Link>
            )}
            <button type="button" onClick={() => setCreated(null)} className="btn btn-secondary">Add another teacher</button>
          </div>
        </div>
      )}

      {activeTab === "single" && !created && (
        <form noValidate onSubmit={(event) => { event.preventDefault(); if (!loading && canSave) handleSubmit(); }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="email" label="Email" wide hint="If they already use Praavyo at another school, we find their account.">
              <input type="email" autoComplete="off" {...field("email")} onChange={(event) => { setExisting(null); set("email")(event); }} onBlur={lookupEmail} />
            </Field>

            {existing && (
              <p role="status" className="rounded-control bg-brand-soft p-3 text-sm text-ink sm:col-span-2">
                {existing.statusHere === "LEFT" ? (
                  <><strong>{existing.name}</strong> worked at your school before. Open them under Teachers, Left, and choose <strong>Rejoin</strong>.</>
                ) : existing.statusHere ? (
                  <><strong>{existing.name}</strong> is already a teacher at your school.</>
                ) : (
                  <><strong>{existing.name}</strong>{existing.username ? ` (@${existing.username})` : ""} already has a Praavyo account. Add them to your school. They keep their own username and password.</>
                )}
              </p>
            )}

            {!existing && (
              <>
                <Field name="fullName" label="Full name" wide>
                  <input type="text" autoComplete="off" {...field("fullName")} onBlur={suggestUsername} />
                </Field>
                <Field name="phone" label="Phone" optional>
                  <input type="tel" autoComplete="off" {...field("phone")} />
                </Field>
                <Field name="focusArea" label="Main subject" optional>
                  <input type="text" autoComplete="off" {...field("focusArea")} />
                </Field>
              </>
            )}

            {canSave && (
              <>
                <Field name="designation" label="Post at your school" optional>
                  <input type="text" autoComplete="off" placeholder="e.g. Senior Teacher" {...field("designation")} />
                </Field>
                <Field name="employmentType" label="Work type">
                  <select {...field("employmentType")}>
                    <option value="FULL_TIME">Full time</option>
                    <option value="PART_TIME">Part time</option>
                    <option value="CONTRACT">Contract</option>
                  </select>
                </Field>
                <Field name="dateOfJoining" label="Joined on" optional>
                  <DatePickerField
                    id="teacher-dateOfJoining"
                    value={formData.dateOfJoining}
                    calendar={calendar}
                    yearsBack={50}
                    onChange={(value) => setFormData((current) => ({ ...current, dateOfJoining: value }))}
                  />
                </Field>
              </>
            )}
          </div>

          {!existing && (
            <details className="group mt-4 rounded-card border border-line">
              <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2">
                <span>
                  <span className="block text-sm font-semibold text-ink">Login and more details</span>
                  <span className="block text-xs text-muted">Optional. A username and password are made for you.</span>
                </span>
                <ChevronDown aria-hidden size={18} className="shrink-0 text-muted transition-transform group-open:rotate-180" />
              </summary>
              <div className="grid gap-4 border-t border-line p-4 sm:grid-cols-2">
                <Field name="username" label="Username" hint="They sign in with this or their email.">
                  <input type="text" autoComplete="off" {...field("username")} />
                </Field>
                <Field name="password" label="Password" hint="10 characters or more. Shown once after saving.">
                  <input type="text" autoComplete="new-password" placeholder="Leave empty to make one" {...field("password")} />
                </Field>
                <Field name="qualification" label="Qualification">
                  <input type="text" autoComplete="off" {...field("qualification")} />
                </Field>
                <Field name="experience" label="Experience in years">
                  <input type="number" inputMode="numeric" min="0" {...field("experience")} />
                </Field>
                <Field name="gender" label="Gender">
                  <select {...field("gender")}>
                    <option value="">Not given</option>
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                  </select>
                </Field>
                <Field name="bloodGroup" label="Blood group">
                  <select {...field("bloodGroup")}>
                    <option value="">Not known</option>
                    {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((group) => <option key={group} value={group}>{group}</option>)}
                  </select>
                </Field>
                <Field name="address" label="Address" wide>
                  <input type="text" autoComplete="off" {...field("address")} />
                </Field>
              </div>
            </details>
          )}

          {canSave && (
            <div className="action-bar mt-5">
              <button type="submit" disabled={loading} className="btn btn-primary max-lg:flex-1">
                {loading ? "Saving..." : existing ? "Add to my school" : "Add teacher"}
              </button>
            </div>
          )}
        </form>
      )}

      {activeTab === "bulk" && (
        <div className="space-y-4">
          <ol className="m-0 list-decimal space-y-1 pl-5 text-sm text-ink">
            <li>Download the empty file and open it in Excel or Google Sheets.</li>
            <li>Write one teacher on each line. Full name and email are needed; the rest can stay empty.</li>
            <li>Save it as CSV and choose it below.</li>
          </ol>
          <button type="button" onClick={downloadCsvTemplate} className="btn btn-secondary max-sm:w-full"><Download aria-hidden /> Download the empty file</button>
          <CSVUploader onUpload={handleBulkUpload} />
        </div>
      )}
    </div>
  );
};

function Field({ name, label, optional = false, hint, wide = false, children }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <label htmlFor={`teacher-${name}`} className="label">
        {label} {optional && <span className="font-normal text-muted">(optional)</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
    </div>
  );
}

export default EnhancedTeacherRegistration;
