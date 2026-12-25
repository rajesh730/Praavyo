"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import ListTabs from "@pravyo/ui/listTabs";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Download as FaDownload, Plus as FaPlus, QrCode, Upload as FaUpload, Settings2 } from "lucide-react";
import { TableSkeleton } from "@/components/shared/Skeletons";
import PaginationControls from "@/components/shared/PaginationControls";
import EmptyState from "@/components/shared/EmptyState";
import ListSearch from "@/components/shared/ListSearch";
import RowToggle from "@/components/shared/RowToggle";
import AppDate from "@/components/common/AppDate";
import AlertBanner from "@/components/ui/AlertBanner";
import TeacherDetailPanel, { describeAssignments } from "@/components/dashboard/TeacherDetailPanel";
import TeacherLoginCardDialog from "@/components/dashboard/TeacherLoginCardDialog";

/** "Current" is everyone still here; those who left are not in it. */
const statusTabs = (counts) => [
  { key: "ALL", label: "Current", count: counts.ACTIVE + counts.INACTIVE },
  { key: "ACTIVE", label: "Active", count: counts.ACTIVE },
  { key: "INACTIVE", label: "Inactive", count: counts.INACTIVE },
  { key: "LEFT", label: "Left", count: counts.LEFT, outside: true },
];

const STATUS_BADGE = {
  ACTIVE: "badge badge-success",
  INACTIVE: "badge badge-warning",
  LEFT: "badge badge-neutral",
};
const STATUS_LABEL = { ACTIVE: "Active", INACTIVE: "Inactive", LEFT: "Left" };
const RESPONSIBILITY_OPTIONS = [
  { value: "CLASS_TEACHER", label: "Class teachers" },
  { value: "SUBJECT_TEACHER", label: "Subject teachers" },
  { value: "UNASSIGNED", label: "Not assigned yet" },
];
const EMPLOYMENT_OPTIONS = [
  { value: "FULL_TIME", label: "Full time" },
  { value: "PART_TIME", label: "Part time" },
  { value: "CONTRACT", label: "Contract" },
];

// Fewer than this are found faster by looking than by searching.
const FEW = 8;

const initialsFor = (name = "Teacher") =>
  name.split(" ").filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "TR";

/**
 * The school's Teacher section: every teacher with a membership here, their
 * responsibilities at a glance, and one "Manage" panel for everything else.
 */
export default function TeacherManager() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [teachers, setTeachers] = useState([]);
  const [counts, setCounts] = useState({ ACTIVE: 0, INACTIVE: 0, LEFT: 0 });
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, totalTeachers: 0, limit: 20 });
  // Filters and the page are remembered until the page is refreshed.
  const [search, setSearch] = useRememberedState("teachers:search", "");
  const [status, setStatus] = useRememberedState("teachers:status", "CURRENT");
  const [grade, setGrade] = useRememberedState("teachers:grade", "");
  const [responsibility, setResponsibility] = useRememberedState("teachers:responsibility", "");
  const [subject, setSubject] = useRememberedState("teachers:subject", "");
  const [employment, setEmployment] = useRememberedState("teachers:employment", "");
  const [rememberedPage, setRememberedPage] = useRememberedState("teachers:page", 1);
  const [filterOptions, setFilterOptions] = useState({ grades: [], subjects: [] });
  const initialPageRef = useRef(rememberedPage);
  const [feedback, setFeedback] = useState(null);
  const [selectedTeacherId, setSelectedTeacherId] = useState(null);
  const [cardTeacher, setCardTeacher] = useState(null);
  // /school/dashboard?tab=teachers&teacher=<id> opens that teacher straight
  // away — used right after registration to assign classes.
  const openTeacherId = selectedTeacherId || searchParams.get("teacher");

  const fetchTeachers = useCallback(async (page = 1) => {
    setLoading(true);
    setFeedback(null);
    try {
      const params = new URLSearchParams({
        page, limit: 20, status,
        ...(search && { search }),
        ...(grade && { grade }),
        ...(responsibility && { responsibility }),
        ...(subject && { subject }),
        ...(employment && { employment }),
      });
      const res = await fetch(`/api/teachers?${params}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Failed to load teachers.");
      setTeachers(data.teachers || []);
      setCounts(data.counts || { ACTIVE: 0, INACTIVE: 0, LEFT: 0 });
      setFilterOptions(data.filterOptions || { grades: [], subjects: [] });
      setPagination(data.pagination || { page: 1, totalPages: 1, totalTeachers: 0, limit: 20 });
      setRememberedPage(data.pagination?.page || page);
    } catch (error) {
      setTeachers([]);
      setFeedback({
        type: "error",
        title: "Teachers could not be loaded",
        message: error.message || "Please retry after checking your connection.",
        retryPage: page,
      });
    } finally {
      setLoading(false);
    }
  }, [search, status, grade, responsibility, subject, employment, setRememberedPage]);

  const filtered = Boolean(search || grade || responsibility || subject || employment);
  // Subjects are listed by title; once a grade is picked, only that grade's.
  const subjectChoices = filterOptions.subjects.filter((entry) => !grade || entry.grades.includes(grade));
  const clearFilters = () => {
    setSearch("");
    setGrade("");
    setResponsibility("");
    setSubject("");
    setEmployment("");
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      const page = initialPageRef.current || 1;
      initialPageRef.current = 1;
      fetchTeachers(page);
    }, 300);
    return () => clearTimeout(timer);
  }, [fetchTeachers]);

  const closePanel = () => {
    setSelectedTeacherId(null);
    if (searchParams.get("teacher")) router.replace("/school/dashboard?tab=teachers");
  };

  const handleExportCsv = () => {
    if (teachers.length === 0) {
      setFeedback({ type: "error", title: "No teachers to export", message: "Adjust filters or add teachers before exporting." });
      return;
    }
    const headers = ["Name", "Username", "Email", "Phone", "Designation", "Responsibilities", "Status", "Joined", "Left"];
    const rows = teachers.map((teacher) => [
      teacher.name || "",
      teacher.username || "",
      teacher.email || "",
      teacher.phone || "",
      teacher.designation || "",
      describeAssignments(teacher.assignments).join("; "),
      STATUS_LABEL[teacher.status] || teacher.status,
      teacher.dateOfJoining ? String(teacher.dateOfJoining).slice(0, 10) : "",
      teacher.leftAt ? String(teacher.leftAt).slice(0, 10) : "",
    ]);
    const escapeCsv = (value) => `"${String(value).replaceAll('"', '""')}"`;
    const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `teachers-${status.toLowerCase()}-page-${pagination.page || 1}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1>Teachers</h1>
        <div className="flex shrink-0 gap-2">
          <Link href="/school/dashboard?tab=register-teacher" className="btn btn-primary"><FaPlus aria-hidden /> Add teacher</Link>
          <OptionsMenu
            label="More for teachers"
            title="Teachers"
            className="btn-icon btn-secondary"
            options={[
              { label: "Add many (CSV file)", icon: FaUpload, href: "/school/dashboard?tab=register-teacher&mode=bulk" },
              { label: "Export this page (CSV)", icon: FaDownload, onSelect: handleExportCsv },
            ]}
          />
        </div>
      </div>

      {feedback && (
        <AlertBanner
          type={feedback.type}
          title={feedback.title}
          message={feedback.message}
          action={feedback.retryPage ? <button type="button" onClick={() => fetchTeachers(feedback.retryPage)} className="btn btn-ghost btn-sm">Retry</button> : null}
        />
      )}

      <ListTabs label="Teacher status" tabs={statusTabs(counts)} active={status === "CURRENT" ? "ALL" : status} onChange={(key) => setStatus(key === "ALL" ? "CURRENT" : key)} />
      {(filtered || counts.ACTIVE + counts.INACTIVE + counts.LEFT > FEW) && (
        <ListSearch
          label="Search teachers"
          search={search}
          onSearch={setSearch}
          onClear={clearFilters}
          selects={[
            {
              name: "All grades", value: grade, options: filterOptions.grades.map((name) => [name, name]),
              onChange: (next) => {
                setGrade(next);
                if (subject && next && !filterOptions.subjects.some((entry) => entry.title === subject && entry.grades.includes(next))) setSubject("");
              },
            },
            {
              name: "All roles", value: responsibility, options: RESPONSIBILITY_OPTIONS.map((option) => [option.value, option.label]),
              onChange: (next) => {
                setResponsibility(next);
                if (next !== "SUBJECT_TEACHER") setSubject("");
              },
            },
            {
              name: "All subjects", value: subject, options: subjectChoices.map(({ title }) => [title, title]),
              onChange: (next) => {
                setSubject(next);
                if (next) setResponsibility("SUBJECT_TEACHER");
              },
            },
            { name: "All job types", value: employment, onChange: setEmployment, options: EMPLOYMENT_OPTIONS.map((option) => [option.value, option.label]) },
          ]}
        />
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="phone-rows is-folding w-full min-w-[860px] text-left text-sm text-ink">
            <thead className="border-b border-line bg-surface text-xs text-muted">
              <tr>
                <th className="px-4 py-2.5">Teacher</th>
                <th className="px-4 py-2.5">Login</th>
                <th className="px-4 py-2.5">Teaches</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-line">
              {loading ? (
                <tr><td colSpan="5" className="p-6 text-center text-muted"><TableSkeleton /></td></tr>
              ) : teachers.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-6 text-center text-muted">
                    <EmptyState
                      title={filtered ? "No teachers match these filters" : status === "LEFT" ? "No teachers have left" : "No teachers here yet"}
                      description={filtered ? "Try a different search or clear the filters." : "Add a teacher, then assign their grades and subjects."}
                    />
                  </td>
                </tr>
              ) : (
                teachers.map((teacher) => {
                  const responsibilities = describeAssignments(teacher.status === "LEFT" ? teacher.endedAssignments : teacher.assignments);
                  return (
                    <tr key={teacher._id} className="align-top transition-colors hover:bg-surface">
                      <td data-cell="main" className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-semibold text-brand-strong">
                            {initialsFor(teacher.name)}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold text-ink">{teacher.name}</span>
                            <span className="block truncate text-xs text-muted">{teacher.designation || "Teacher"}</span>
                            {teacher.worksElsewhere && <span className="mt-1 inline-block text-xs text-brand-strong">Also at another school</span>}
                          </span>
                        </div>
                        <RowToggle label={teacher.name} />
                      </td>
                      <td data-label="Login" className="px-4 py-3">
                        <div className="font-medium text-ink">{teacher.username || <span className="text-muted">No username</span>}</div>
                        <div className="text-xs text-muted">{teacher.email}</div>
                        {teacher.phone && <div className="text-xs text-muted">{teacher.phone}</div>}
                        {teacher.status !== "LEFT" && (
                          <button
                            type="button"
                            onClick={() => setCardTeacher(teacher)}
                            className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-brand-strong hover:underline"
                          >
                            <QrCode size={14} aria-hidden /> Login card
                          </button>
                        )}
                      </td>
                      <td data-label="Teaches" className="px-4 py-3">
                        {responsibilities.length === 0 ? (
                          <span className="text-xs text-muted">{teacher.status === "LEFT" ? "—" : "Not assigned yet"}</span>
                        ) : (
                          <ul className={`space-y-1 ${teacher.status === "LEFT" ? "opacity-60" : ""}`}>
                            {responsibilities.map((line, index) => (
                              <li key={`${line}-${index}`}>
                                <span className={line.endsWith("Class Teacher") ? "badge badge-brand text-xs" : "badge badge-neutral text-xs"}>{line}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                      <td data-label="Status" className="px-4 py-3">
                        <span className={`${STATUS_BADGE[teacher.status]} text-xs`}>{STATUS_LABEL[teacher.status]}</span>
                        {teacher.status === "LEFT" && (
                          <div className="mt-1 text-xs text-muted">on <AppDate value={teacher.leftAt} fallback="—" /></div>
                        )}
                      </td>
                      <td data-cell="actions" className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedTeacherId(teacher._id)}
                          className="btn btn-secondary btn-sm inline-flex items-center gap-1.5"
                        >
                          <Settings2 size={14} aria-hidden /> {teacher.status === "LEFT" ? "View" : "Manage"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {!loading && teachers.length > 0 && (
          <PaginationControls
            inCard
            currentPage={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={(page) => fetchTeachers(page)}
            totalItems={pagination.totalTeachers}
            start={pagination.start}
            end={pagination.end}
          />
        )}
      </div>

      {cardTeacher && <TeacherLoginCardDialog teacher={cardTeacher} onClose={() => setCardTeacher(null)} />}

      {openTeacherId && (
        <TeacherDetailPanel
          teacherId={openTeacherId}
          onClose={closePanel}
          onChanged={() => fetchTeachers(pagination.page || 1)}
        />
      )}
    </div>
  );
}
