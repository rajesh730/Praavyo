import { readJson } from "@/lib/client/readJson";
import React, { useState, useEffect } from "react";
import { Download } from "lucide-react";
import Modal from "../shared/Modal";
import CSVUploader from "../shared/CSVUploader";
import { STUDENT_DRAFT_PREFIX } from "@pravyo/ui/signOutDevice";
import StudentRegistrationSteps from "@/components/school/StudentRegistrationSteps";
import ConnectStudentPanel from "@/components/school/ConnectStudentPanel";
import { formatConnectCode, normalizeConnectCode } from "@pravyo/core/independentStudents";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { DEFAULT_STUDENT_PASSWORD } from "@/lib/auth/passwordGenerator";
import {
  buildNormalizedRow,
  getRowValue,
  friendlyUploadError,
  buildFailedRowsCsv,
  downloadTextFile,
} from "@/lib/shared/bulkUpload";

const EMPTY_FORM = {
  // Student
  fullName: "",
  phone: "",
  dateOfBirth: "",
  gender: "",
  address: "",
  bloodGroup: "",
  // Class
  grade: "",
  section: "",
  rollNumber: "",
  registrationNumber: "",
  iemisNumber: "",
  // Parent
  guardianRelationship: "FATHER",
  parentName: "",
  parentContactNumber: "",
  parentEmail: "",
  parentAlternativeContact: "",
};

function readDraft(key) {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key));
    if (draft?.form) return { form: { ...EMPTY_FORM, ...draft.form }, step: Math.min(3, Math.max(0, Number(draft.step) || 0)) };
  } catch { /* no draft, or storage blocked */ }
  return { form: EMPTY_FORM, step: 0 };
}

const EnhancedStudentRegistration = ({ schoolId, onSuccess }) => {
  const scrollToTop = () => {
    if (typeof window === "undefined") return;
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const parseDateValue = (value) => {
    if (!value) return null;
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed;
  };

  const { calendar } = useCalendarPreference();
  const [activeTab, setActiveTab] = useState("single"); // 'single', 'code' or 'bulk'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [bulkResult, setBulkResult] = useState(null);
  const [bulkUploadStatus, setBulkUploadStatus] = useState(null);
  const [grades, setGrades] = useState([]);
  const [sectionsByGrade, setSectionsByGrade] = useState({});
  
  const [duplicateWarning, setDuplicateWarning] = useState(null);

  // Form State
  const draftKey = `${STUDENT_DRAFT_PREFIX}${schoolId || ""}`;
  const [draftForm, setFormData] = useState(() => readDraft(draftKey).form);
  const [draftStep, setStep] = useState(() => readDraft(draftKey).step);
  // Set while a student's own account is being connected: { code, student,
  // form, step }. Kept apart from the draft, which would survive a refresh
  // without the code and then create a second account.
  const [connecting, setConnecting] = useState(null);
  const [mergeMatch, setMergeMatch] = useState(null);
  const formData = connecting ? connecting.form : draftForm;
  const step = connecting ? connecting.step : draftStep;
  const [registered, setRegistered] = useState(null);

  // Typed details survive a refresh in this tab, until saved or signed out.
  const saveDraft = (form, nextStep) => {
    if (connecting) {
      setConnecting({ ...connecting, form, step: nextStep });
      return;
    }
    setFormData(form);
    setStep(nextStep);
    try { sessionStorage.setItem(draftKey, JSON.stringify({ form, step: nextStep })); } catch { /* storage blocked: the form still works */ }
  };

  // Fetch grades
  useEffect(() => {
    const fetchGrades = async () => {
      if (!schoolId) {
        return;
      }
      try {
        const response = await fetch(`/api/schools/${schoolId}/config`);

        if (!response.ok) {
          return;
        }

        const data = await readJson(response);

        if (data.data?.grades) {
          setGrades(data.data.grades);
        }
      } catch (err) {
        setGrades([]);
      }
    };
    fetchGrades();
    // Sections are configured per grade in the school dashboard.
    fetch("/api/school/sections", { cache: "no-store" })
      .then((response) => (response.ok ? readJson(response) : {}))
      .then((data) => setSectionsByGrade(Object.fromEntries((data?.sections || []).map((row) => [row.grade, row.sections || []]))))
      .catch(() => setSectionsByGrade({}));
  }, [schoolId]);

  const gradeSectionOptions = sectionsByGrade[formData.grade] || [];

  const handleSubmit = async ({ duplicateConfirmed = false } = {}) => {
    setError("");
    setSuccess("");
    
    // Validation
    if (!formData.fullName || !formData.grade || !formData.rollNumber || !formData.registrationNumber.trim() || !formData.iemisNumber.trim()) {
      setError("Please fill in all required student details (Name, Grade, Roll Number, Registration Number, Student IEMIS Number)");
      return;
    }
    if (gradeSectionOptions.length && !formData.section) {
      setError(`Choose a section for ${formData.grade}.`);
      return;
    }

    setLoading(true);

    try {
      // Split Full Name
      const nameParts = formData.fullName.trim().split(" ");
      const firstName = nameParts[0];
      const lastName = nameParts.slice(1).join(" ") || "."; // Default if no last name

      // The server sets the starting password (password@123) and the username.
      const payload = {
        // Student
        firstName,
        lastName,
        name: formData.fullName,
        phone: formData.phone,
        dateOfBirth: formData.dateOfBirth || new Date(),
        gender: formData.gender || "OTHER",
        rollNumber: formData.rollNumber,
        registrationNumber: formData.registrationNumber.trim(),
        iemisNumber: formData.iemisNumber.trim(),
        grade: formData.grade,
        section: formData.section,
        address: formData.address,
        bloodGroup: formData.bloodGroup,
        
        // Parent
        guardianRelationship: formData.guardianRelationship,
        parentName: formData.parentName || "To be added",
        parentContactNumber: formData.parentContactNumber || "To be added",
        parentEmail: formData.parentEmail,
        parentAlternativeContact: formData.parentAlternativeContact,
        duplicateConfirmed,
        
        school: schoolId,
      };

      if (connecting) {
        // What the school left empty stays as the student gave it.
        if (!formData.dateOfBirth) delete payload.dateOfBirth;
        if (!formData.gender) delete payload.gender;
      }
      const response = await fetch(connecting ? "/api/school/student-connect" : "/api/students/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(connecting ? { ...payload, action: "add", code: connecting.code } : payload),
      });

      const data = await readJson(response);

      if (!response.ok) {
        if (data.code === "POSSIBLE_STUDENT_DUPLICATE" || data.code === "STUDENT_ALREADY_REGISTERED") {
          setDuplicateWarning({
            message: data.message,
            details: data.details || {},
          });
          return;
        }
        throw new Error(data.message || "Registration failed");
      }

      if (connecting) {
        finishConnecting({ name: formData.fullName.trim(), iemisNumber: data.data?.iemisNumber });
        return;
      }
      setRegistered({
        name: formData.fullName.trim(),
        iemis: formData.iemisNumber.trim().toUpperCase(),
        password: DEFAULT_STUDENT_PASSWORD,
      });
      // The next student is usually in the same class.
      saveDraft({ ...EMPTY_FORM, grade: formData.grade, section: formData.section }, 0);
      try { sessionStorage.removeItem(draftKey); } catch { /* nothing stored */ }
      scrollToTop();
      if (onSuccess) onSuccess();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const startConnecting = ({ code, student }) => {
    setError("");
    setRegistered(null);
    setConnecting({
      code,
      student,
      step: 0,
      form: { ...EMPTY_FORM, fullName: student.name, grade: grades.includes(student.grade) ? student.grade : "" },
    });
    setActiveTab("single");
    scrollToTop();
  };

  const finishConnecting = ({ name, iemisNumber }) => {
    setRegistered({ name, iemis: iemisNumber, connected: true });
    setConnecting(null);
    setMergeMatch(null);
    setActiveTab("single");
    scrollToTop();
    if (onSuccess) onSuccess();
  };

  const chooseTab = (tab) => {
    setConnecting(null);
    setMergeMatch(null);
    setError("");
    setActiveTab(tab);
  };

  const handleBulkUpload = async (parsedData) => {
    setLoading(true);
    setError("");
    setSuccess("");
    setBulkResult(null);
    setBulkUploadStatus({
      label: "Checking CSV rows",
      detail: `${parsedData.length} row(s) found in the selected file.`,
    });
    try {
        // 1. Map + validate every row in the browser first, keeping the original
        //    CSV row so failures can be exported and fixed.
        const valid = [];
        const invalid = [];

        parsedData.forEach((row, index) => {
            const rowNumber = index + 2; // +1 for header line, +1 for 1-based
            const normalizedRow = buildNormalizedRow(row);
            const fullName = String(getRowValue(normalizedRow, ["fullname", "name"])).trim();
            const rollNumber = String(getRowValue(normalizedRow, ["rollnumber", "rollno", "roll"])).trim();
            const registrationNumber = String(getRowValue(normalizedRow, ["registrationnumber", "registrationno", "regno", "regnumber"])).trim();
            const iemisNumber = String(getRowValue(normalizedRow, ["iemisnumber", "iemisno", "iemis"])).trim();
            const grade = String(getRowValue(normalizedRow, ["grade", "class"])).trim();

            const missing = [];
            if (!fullName) missing.push("FullName");
            if (!rollNumber) missing.push("RollNumber");
            if (!registrationNumber) missing.push("RegistrationNumber");
            if (!iemisNumber) missing.push("IEMISNumber");
            if (!grade) missing.push("Grade");

            if (missing.length > 0) {
                invalid.push({
                    name: fullName || "(no name)",
                    rowNumber,
                    reason: `Missing required value(s): ${missing.join(", ")}`,
                    row,
                });
                return;
            }

            const nameParts = fullName.split(" ").filter(Boolean);
            const firstName = nameParts[0] || "";
            const lastName = nameParts.slice(1).join(" ") || ".";
            const parsedDob = parseDateValue(getRowValue(normalizedRow, ["dateofbirth", "dob"]));
            const username = fullName.toLowerCase().replace(/\s+/g, "");
            const guardianRelationship =
                String(getRowValue(normalizedRow, ["guardianrelationship", "relationship"]))
                    .trim()
                    .toUpperCase() || "FATHER";

            valid.push({
                _row: row,
                _rowNumber: rowNumber,
                firstName,
                lastName,
                username,
                email: getRowValue(normalizedRow, ["email"]) || "",
                grade,
                section: String(getRowValue(normalizedRow, ["section"])).trim(),
                rollNumber,
                registrationNumber,
                iemisNumber,
                phone: getRowValue(normalizedRow, ["phone", "phonenumber", "contact"]),
                address: getRowValue(normalizedRow, ["address"]),
                gender: getRowValue(normalizedRow, ["gender"]) || "OTHER",
                dateOfBirth: parsedDob || new Date(),
                bloodGroup: getRowValue(normalizedRow, ["bloodgroup", "blood"]),
                guardianRelationship,
                parentName: getRowValue(normalizedRow, ["guardianname", "parentname", "fathername", "mothername"]) || "To be added",
                parentContactNumber: getRowValue(normalizedRow, ["guardianphone", "parentphone", "parentcontact", "guardiancontact"]) || "To be added",
                parentEmail: getRowValue(normalizedRow, ["guardianemail", "parentemail"]) || "",
                parentAlternativeContact: getRowValue(normalizedRow, ["guardianaltphone", "alternatephone", "secondaryphone"]),
            });
        });

        // 2. Nothing usable: explain why (empty file vs. header/cell problems).
        if (valid.length === 0) {
            if (invalid.length === 0) {
                throw new Error("Your file has no data rows. Add students below the header row and try again.");
            }
            setBulkResult({ success: [], failed: invalid });
            setError("No students could be uploaded. Your column headers may not match the template, or required cells (FullName, RollNumber, RegistrationNumber, IEMISNumber, Grade) are empty. Use \"Download Template\" and compare your headings.");
            scrollToTop();
            return;
        }

        // 3. Send only the valid rows.
        setBulkUploadStatus({
          label: "Creating student accounts",
          detail:
            invalid.length > 0
              ? `${valid.length} valid row(s) are being uploaded. ${invalid.length} row(s) will need correction.`
              : `${valid.length} valid row(s) are being uploaded.`,
        });
        const students = valid.map(({ _row, _rowNumber, ...clean }) => clean);
        const response = await fetch("/api/students/bulk-register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ students, schoolId }),
        });

        let data = {};
        try { data = await response.json(); } catch { /* non-JSON error page */ }

        if (!response.ok) {
            throw new Error(friendlyUploadError(response.status, data.message, "students"));
        }

        setBulkUploadStatus({
          label: "Preparing upload summary",
          detail: "Reviewing successful rows and rows that need attention.",
        });
        const resultData = data.data || { success: [], failed: [] };

        // 4. Combine the browser-side invalid rows with any server-side failures,
        //    recovering the original CSV row for each so they can be re-exported.
        const serverFailed = (resultData.failed || []).map((f) => {
            const match = valid.find(
                (v) => v.firstName === f.student?.firstName && v.rollNumber === f.student?.rollNumber
            );
            const fullName = f.student
                ? `${f.student.firstName || ""} ${f.student.lastName || ""}`.trim()
                : "Unknown";
            return {
                name: fullName || "Unknown",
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
        setBulkUploadStatus(null);
        setLoading(false);
    }
  };

  const downloadFailedRows = () => {
    if (!bulkResult?.failed?.length) return;
    downloadTextFile("students_failed_rows.csv", buildFailedRowsCsv(bulkResult.failed));
  };

  const downloadCsvTemplate = () => {
    const headers = [
        "FullName*", 
        "RollNumber*", 
        "RegistrationNumber*", 
        "IEMISNumber", 
        "Grade*", 
        "Section", 
        "Gender", 
        "DateOfBirth", 
        "Phone", 
        "Address", 
        "BloodGroup", 
        "GuardianRelationship", 
        "GuardianName", 
        "GuardianPhone", 
        "GuardianEmail", 
        "GuardianAltPhone"
    ];
      const sampleRow = [
        "Sujan Shrestha",
        "12",
        "REG-2083-001",
        "IEMIS-2083-0001",
        "8",
        "A",
        "MALE",
        "2011-06-12",
        "9812345678",
        "Bhaktapur",
        "O+",
        "FATHER",
        "Ram Shrestha",
        "9800000000",
        "ram.shrestha@example.com",
        "9841000000"
      ];
    
      const csvContent = `${headers.join(",")}\n${sampleRow.join(",")}\n`;

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "student_registration_template.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="card text-ink p-4 sm:p-5 max-w-4xl mx-auto">
      <Modal
        isOpen={Boolean(duplicateWarning)}
        onClose={() => {
          if (!loading) setDuplicateWarning(null);
        }}
        title={duplicateWarning?.details?.canConfirmDifferent ? "Possible duplicate student" : "Student already registered"}
        panelClassName="max-w-xl"
      >
        <div className="space-y-4">
          <div className="rounded-control border border-warning-line bg-warning-soft p-4 text-sm text-warning-strong">
            <p className="font-semibold">{duplicateWarning?.message}</p>
            <p className="mt-1">Please check whether this is the same student before creating another account.</p>
          </div>

          {duplicateWarning?.details?.matches?.map((match) => (
            <div key={match.id} className="rounded-control border border-line p-4 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold text-ink">{match.name}</p>
                <span className="badge badge-neutral">Already registered</span>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-muted">
                <div><dt className="text-xs text-subtle">Grade</dt><dd>{match.grade || "—"}</dd></div>
                <div><dt className="text-xs text-subtle">Section</dt><dd>{match.section || "—"}</dd></div>
                <div><dt className="text-xs text-subtle">Roll number</dt><dd>{match.rollNumber || "—"}</dd></div>
                <div><dt className="text-xs text-subtle">Registration no.</dt><dd>{match.registrationNumber || "—"}</dd></div>
              </dl>
              <p className="mt-3 text-xs text-subtle">Matched: {match.matchingFields.join(", ")}</p>
            </div>
          ))}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={loading}
              onClick={() => {
                const match = duplicateWarning?.details?.matches?.[0];
                setDuplicateWarning(null);
                if (connecting && match) {
                  // Their record is already here: join the two instead.
                  setMergeMatch({ code: connecting.code, student: connecting.student, match });
                  setConnecting(null);
                  setActiveTab("code");
                  return;
                }
                setError("Registration cancelled. Use the existing student record if this is the same student.");
              }}
            >
              Yes, this is the same student
            </button>
            {duplicateWarning?.details?.canConfirmDifferent && (
              <button
                type="button"
                className="btn btn-primary"
                disabled={loading}
                onClick={() => {
                  setDuplicateWarning(null);
                  handleSubmit({ duplicateConfirmed: true });
                }}
              >
                No, register a different student
              </button>
            )}
          </div>
        </div>
      </Modal>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <h1>Add student</h1>
      <div className="grid grid-cols-3 gap-1 rounded-card bg-brand-soft p-1">
            <button 
                type="button"
                aria-pressed={activeTab === "single"}
                onClick={() => chooseTab("single")}
                className={`btn btn-ghost font-semibold transition-colors ${activeTab === 'single' ? 'bg-brand text-white' : 'text-muted hover:bg-surface hover:text-brand-strong'}`}
            >
                One student
            </button>
            <button
                type="button"
                aria-pressed={activeTab === "code"}
                onClick={() => chooseTab("code")}
                className={`btn btn-ghost font-semibold transition-colors ${activeTab === 'code' ? 'bg-brand text-white' : 'text-muted hover:bg-surface hover:text-brand-strong'}`}
            >
                Has a code
            </button>
            <button 
                type="button"
                aria-pressed={activeTab === "bulk"}
                onClick={() => chooseTab("bulk")}
                className={`btn btn-ghost font-semibold transition-colors ${activeTab === 'bulk' ? 'bg-brand text-white' : 'text-muted hover:bg-surface hover:text-brand-strong'}`}
            >
                Many (CSV file)
            </button>
        </div>
      </div>

      {error && (
        <div className="bg-danger-soft border border-danger-line text-danger px-4 py-3 rounded-control mb-4">
          {error}
        </div>
      )}

      {success && (
        <div className="bg-success-soft border border-success-line text-success px-4 py-3 rounded-control mb-4 break-all">
          {success}
        </div>
      )}

      {bulkUploadStatus && activeTab === "bulk" && (
        <div
          className="card mb-4 p-4"
          role="status"
          aria-live="polite"
        >
          <div className="flex items-start gap-3">
            <span
              className="spinner mt-0.5 h-9 w-9 shrink-0 text-brand-strong"
              style={{ "--pravyo-ring": "4px" }}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <p className="font-semibold text-ink">
                  {bulkUploadStatus.label}
                </p>
                <span className="badge badge-neutral inline-flex w-fit items-center gap-2 text-xs">
                  <span className="" aria-hidden="true">
                    <span />
                    <span />
                    <span />
                  </span>
                  In progress
                </span>
              </div>
              <p className="mt-1 text-sm text-muted">
                {bulkUploadStatus.detail}
              </p>
              <div className="mt-4">
                <span />
              </div>
            </div>
          </div>
        </div>
      )}

      {bulkResult && activeTab === 'bulk' && (
        <div className="mb-4 space-y-4">
            {/* Success List */}
            {bulkResult.success.length > 0 && (
                <div className="bg-success-soft border border-success-line rounded-control p-4">
                  <h4 className="text-success font-medium mb-2">Successfully Registered ({bulkResult.success.length})</h4>
                    <div className="max-h-40 overflow-y-auto pr-2">
                    <ul className="list-disc list-inside text-sm text-success space-y-1">
                            {bulkResult.success.map((s, i) => (
                                <li key={i}>
                                    <span className="font-medium">{s.name}</span> 
                          <span className="text-success ml-2 text-xs">({s.username})</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            )}

            {/* Failed List */}
            {bulkResult.failed.length > 0 && (
                <div className="bg-danger-soft border border-danger-line rounded-control p-4">
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <h4 className="text-danger font-medium">Need attention ({bulkResult.failed.length})</h4>
                    <button
                      onClick={downloadFailedRows}
                      className="btn btn-secondary btn-sm flex items-center gap-1.5 font-medium transition-colors shrink-0"
                    >
                      <Download size={14} /> Download failed rows
                    </button>
                  </div>
                  <p className="text-xs text-danger mb-3">
                    Fix these rows in the downloaded file, then upload it again. Already-added students are skipped automatically.
                  </p>
                    <div className="max-h-48 overflow-y-auto pr-2">
                    <ul className="space-y-2 text-sm text-danger">
                            {bulkResult.failed.map((f, i) => (
                        <li key={i} className="border-b border-danger-line pb-2 last:border-0 last:pb-0">
                          <div className="font-medium text-danger">
                                        {f.rowNumber ? `Row ${f.rowNumber}: ` : ""}{f.name || 'Unknown'}
                                    </div>
                          <div className="text-xs opacity-80 mt-0.5 text-danger">Reason: {f.reason}</div>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
            )}
        </div>
      )}

      {connecting && activeTab === "single" && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-card bg-brand-soft p-3 text-sm">
          <p className="text-ink">
            Connecting <strong>{connecting.student.name}</strong> ({formatConnectCode(normalizeConnectCode(connecting.code))}). Check every detail and correct what is wrong.
          </p>
          <button type="button" className="btn btn-secondary btn-sm" disabled={loading} onClick={() => chooseTab("code")}>Cancel</button>
        </div>
      )}

      {activeTab === "code" ? (
        <ConnectStudentPanel
          key={mergeMatch?.code || "new"}
          initial={mergeMatch}
          onAddNew={startConnecting}
          onConnected={finishConnecting}
        />
      ) : activeTab === "single" ? (
        <StudentRegistrationSteps
          form={formData}
          onChange={(form) => saveDraft(form, step)}
          grades={grades}
          sections={gradeSectionOptions}
          calendar={calendar}
          saving={loading}
          step={step}
          onStep={(next) => { setError(""); saveDraft(formData, next); }}
          onSubmit={() => handleSubmit()}
          registered={registered}
          submitLabel={connecting ? "Connect student" : undefined}
          savingLabel={connecting ? "Connecting…" : undefined}
          onAddAnother={() => { setRegistered(null); setStep(0); }}
          listHref="/school/dashboard?tab=students"
        />
      ) : (
        <div className="space-y-4">
          <div className="card p-4 sm:p-5">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div>
                <h3 className="font-medium text-ink mb-2">Upload Student Data</h3>
                <div className="text-muted text-sm space-y-2">
                  <p>Upload a CSV file with the following headers:</p>
                  <div className="card p-3 font-mono text-xs overflow-x-auto text-ink">
                    <span className="text-danger">FullName*</span>, 
                    <span className="text-danger"> RollNumber*</span>, 
                    <span className="text-danger"> RegistrationNumber*</span>, 
                    <span className="text-danger"> IEMISNumber*</span>, 
                    <span className="text-danger"> Grade*</span>, 
                    <span className="text-brand-strong"> Section</span>, 
                    <span className="text-brand-strong"> Gender</span>, 
                    <span className="text-brand-strong"> DateOfBirth</span>, 
                    <span className="text-brand-strong"> Phone</span>, 
                    <span className="text-brand-strong"> Address</span>, 
                    <span className="text-brand-strong"> BloodGroup</span>, 
                    <span className="text-brand-strong"> GuardianRelationship</span>, 
                    <span className="text-brand-strong"> GuardianName</span>, 
                    <span className="text-brand-strong"> GuardianPhone</span>, 
                    <span className="text-brand-strong"> GuardianEmail</span>, 
                    <span className="text-brand-strong"> GuardianAltPhone</span>
                  </div>
                  <p className="text-xs text-subtle">
                    <span className="text-danger">* Mandatory Fields</span> | 
                    <span className="text-brand-strong"> Optional Fields</span>
                  </p>
                  <p className="text-xs text-subtle">
                    Template includes one demo row. Replace it with your data before upload.
                    Section is required for any grade that has sections set up.
                  </p>
                </div>
              </div>
              <div className="flex flex-col gap-2 md:items-end">
                <button
                  onClick={downloadCsvTemplate}
                  className="btn btn-primary flex items-center gap-2 transition-colors shrink-0"
                >
                  <Download size={16} /> Download Template
                </button>
                <div className="card p-3 text-xs text-muted max-w-[260px]">
                  <div className="font-semibold text-brand-strong">Demo row preview</div>
                  <div className="mt-2 space-y-1 text-muted">
                    <div>Name: Sujan Shrestha</div>
                    <div>Roll: 12 | Grade: 8</div>
                    <div>Guardian: Ram Shrestha</div>
                  </div>
                </div>
              </div>
            </div>
            {bulkResult && (
              <div className="card mt-5 p-4 text-sm text-ink">
                <div className="font-semibold text-ink">Bulk upload summary</div>
                <div className="mt-2 flex flex-wrap gap-3 text-sm text-muted">
                  <span>Processed: {bulkResult.success.length + bulkResult.failed.length}</span>
                  <span className="text-success">Success: {bulkResult.success.length}</span>
                  <span className="text-danger">Failed: {bulkResult.failed.length}</span>
                </div>
              </div>
            )}
            <div className="mt-4">
              <CSVUploader
                onUpload={handleBulkUpload}
                uploadingLabel="Uploading student rows"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EnhancedStudentRegistration;
