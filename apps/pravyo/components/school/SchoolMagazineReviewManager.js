"use client";

import { useCallback, useEffect, useState } from "react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import { bsAcademicYearLabel } from "@pravyo/core/nepaliDate";
import { BookOpen as FaBookOpen } from "lucide-react";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import EmptyState from "@/components/shared/EmptyState";
import ListSearch from "@/components/shared/ListSearch";
import PaginationControls from "@/components/shared/PaginationControls";
import WritingReader, { writerLine } from "@/components/writing/WritingReader";
import PublishingTable, { PlacementSwitch } from "@/components/school/PublishingTable";
import WritingEditForm from "@/components/school/WritingEditForm";

// Fewer than this are found faster by looking than by searching.
const FEW = 5;

// The school uses the defaults. A class teacher's Publishing Desk passes the
// /api/teacher/publishing endpoints, their class grades and trackUnread=false
// (the unread dots are the school's own; a teacher never clears them).
export default function SchoolMagazineReviewManager({
  selectedGrade,
  onGradeChange,
  providedGradeOptions = [],
  listEndpoint = "/api/school/magazine-submissions",
  articleEndpoint = "/api/school/magazine",
  trackUnread = true,
}) {
  // Remembered until the page is refreshed.
  const [activeGrade, setActiveGrade] = useRememberedState("magazine-review:grade", "ALL");
  const [gradeOptions, setGradeOptions] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [editingSubmission, setEditingSubmission] = useState(false);
  const [search, setSearch] = useRememberedState("magazine-review:search", "");
  const [year, setYear] = useRememberedState("magazine-review:year", "");
  const [years, setYears] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    totalPages: 1,
    totalItems: 0,
    limit: 20,
  });
  const effectiveGrade = selectedGrade || activeGrade;
  const effectiveGradeOptions =
    providedGradeOptions.length > 0 ? providedGradeOptions : gradeOptions;

  const loadSubmissions = useCallback(
    async (page = 1) => {
      try {
        setLoading(true);
        setError("");
        const params = new URLSearchParams({
          status: "POSTED",
          page: String(page),
          limit: "12",
        });
        if (search.trim()) params.append("search", search.trim());
        if (effectiveGrade !== "ALL") params.append("grade", effectiveGrade);
        if (year) params.append("year", year);
        const res = await fetch(`${listEndpoint}?${params}`, {
          cache: "no-store",
        });
        const payload = await res.json().catch(() => ({}));

        if (!res.ok) {
          throw new Error(payload.message || "Failed to load submissions");
        }

        setSubmissions(Array.isArray(payload.submissions) ? payload.submissions : []);
        if (Array.isArray(payload.years)) setYears(payload.years);
        if (payload.pagination) {
          setPagination(payload.pagination);
        }
      } catch (loadError) {
        setError(loadError.message || "Failed to load submissions");
      } finally {
        setLoading(false);
      }
    },
    [effectiveGrade, listEndpoint, search, year]
  );

  useEffect(() => {
    // When the parent already supplies grade options, don't refetch them here —
    // that's a wasted request and the result would be ignored anyway.
    if (providedGradeOptions.length > 0) return;

    async function loadGrades() {
      try {
        const res = await fetch("/api/school/grade-structure", {
          cache: "no-store",
        });
        const payload = await res.json().catch(() => ({}));
        const grades = Array.isArray(payload.grades)
          ? payload.grades.map((grade) => grade.name || grade._id || grade)
          : [];
        setGradeOptions(grades.filter(Boolean));
      } catch {
        setGradeOptions([]);
      }
    }

    void loadGrades();
  }, [providedGradeOptions.length]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadSubmissions(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [effectiveGrade, loadSubmissions]);

  const updateGrade = (grade) => {
    if (onGradeChange) {
      onGradeChange(grade);
      return;
    }
    setActiveGrade(grade);
  };

  const openSubmission = (submission) => {
    setSelectedSubmission(submission);
    setEditingSubmission(false);
    setSuccess("");
    setError("");

    // Opening a post marks that specific post read → its unread dot clears.
    if (trackUnread && submission?.isUnread) {
      setSubmissions((current) =>
        current.map((item) =>
          item.id === submission.id ? { ...item, isUnread: false } : item
        )
      );
      fetch(`${articleEndpoint}/${submission.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "MARK_READ" }),
      }).catch(() => {});
    }
  };

  const handleWallAction = async (submission, action) => {
    if (!submission) return;

    try {
      setBusyId(submission.id);
      setError("");
      setSuccess("");

      const res = await fetch(`${articleEndpoint}/${submission.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(payload.message || "Failed to update writing");
      }

      setSuccess(payload.message || "Writing updated");
      if (payload.article?.id) {
        setSubmissions((currentSubmissions) =>
          currentSubmissions.map((item) =>
            item.id === payload.article.id
              ? {
                  ...item,
                  showOnSchoolWall:
                    payload.article.showOnSchoolWall ?? item.showOnSchoolWall,
                  isPublished: payload.article.isPublished ?? item.isPublished,
                  isGlobalWallPublished:
                    payload.article.isGlobalWallPublished ?? item.isGlobalWallPublished,
                }
              : item
          )
        );
      }
      setSelectedSubmission((current) =>
        current && payload.article?.id === current.id
          ? {
              ...current,
              showOnSchoolWall: payload.article.showOnSchoolWall ?? current.showOnSchoolWall,
              isPublished: payload.article.isPublished ?? current.isPublished,
              isGlobalWallPublished: payload.article.isGlobalWallPublished ?? current.isGlobalWallPublished,
            }
          : current
      );
    } catch (reviewError) {
      setError(reviewError.message || "Failed to update writing");
    } finally {
      setBusyId("");
    }
  };

  const searching = Boolean(search || year || effectiveGrade !== "ALL");
  const clear = () => { setSearch(""); setYear(""); updateGrade("ALL"); };

  return (
    <div className="space-y-4">
      <h2 className="sr-only">Free Writing</h2>

      {error && <AlertBanner type="error" title="School wall failed" message={error} />}
      {success && <AlertBanner type="success" title="School wall updated" message={success} />}

      {(searching || (pagination.totalItems || pagination.totalSubmissions || 0) > FEW) && (
        <ListSearch
          label="Search writing or student"
          search={search}
          onSearch={setSearch}
          onClear={clear}
          selects={[
            { name: "All grades", value: effectiveGrade === "ALL" ? "" : effectiveGrade, onChange: (next) => updateGrade(next || "ALL"), options: effectiveGradeOptions.map((grade) => [grade, grade]) },
            { name: "All years", value: year, onChange: setYear, options: years.map((start) => [String(start), `${bsAcademicYearLabel(start)} BS`]) },
          ]}
        />
      )}

      {loading ? (
        <LoadingState
          title="Loading school wall"
          message="Preparing student posts for the school wall."
        />
      ) : submissions.length === 0 ? (
        <EmptyState
          icon={FaBookOpen}
          title={searching ? "No writing matches" : "No student writing yet"}
          description={searching ? "" : "It appears here when a student sends it to the school."}
        />
      ) : (
        <div className="space-y-3">
          <PublishingTable
            rows={submissions}
            isNew={(submission) => Boolean(submission.isUnread)}
            onOpen={openSubmission}
            statusHeader="School wall"
            renderStatus={(submission) => (
              <PlacementSwitch
                on={Boolean(submission.showOnSchoolWall)}
                busy={busyId === submission.id}
                label={`School wall for ${submission.title}`}
                onToggle={() =>
                  handleWallAction(submission, submission.showOnSchoolWall ? "HIDE_SCHOOL_WALL" : "SHOW_SCHOOL_WALL")
                }
              />
            )}
            status2Header="Global wall"
            renderStatus2={(submission) => (
              <PlacementSwitch
                on={Boolean(submission.isPublished)}
                busy={busyId === submission.id}
                label={`Global wall for ${submission.title}`}
                onToggle={() =>
                  handleWallAction(submission, submission.isPublished ? "UNPUBLISH_HOMEPAGE" : "PUBLISH_HOMEPAGE")
                }
              />
            )}
          />

          <PaginationControls
            currentPage={pagination.page || pagination.currentPage || 1}
            totalPages={pagination.totalPages || 1}
            onPageChange={(page) => loadSubmissions(page)}
            totalItems={pagination.totalItems}
            start={pagination.start}
            end={pagination.end}
          />
        </div>
      )}

      {selectedSubmission && (
        <WritingReader
          writing={selectedSubmission}
          about={writerLine(selectedSubmission)}
          onClose={() => { setSelectedSubmission(null); setEditingSubmission(false); }}
          editor={editingSubmission && (
            <WritingEditForm
              article={selectedSubmission}
              endpoint={articleEndpoint}
              onCancel={() => setEditingSubmission(false)}
              onSaved={(saved, message) => {
                const merge = (item) => (item.id === selectedSubmission.id ? { ...item, ...saved, id: item.id } : item);
                setSubmissions((current) => current.map(merge));
                setSelectedSubmission((current) => (current ? merge(current) : current));
                setEditingSubmission(false);
                setSuccess(message || "Changes saved");
              }}
            />
          )}
          footer={(
            <>
              <span className="inline-flex items-center gap-3">
                School wall
                <PlacementSwitch
                  on={Boolean(selectedSubmission.showOnSchoolWall)}
                  busy={busyId === selectedSubmission.id}
                  label="School wall"
                  onToggle={() =>
                    handleWallAction(selectedSubmission, selectedSubmission.showOnSchoolWall ? "HIDE_SCHOOL_WALL" : "SHOW_SCHOOL_WALL")
                  }
                />
              </span>
              <span className="inline-flex items-center gap-3">
                Global wall
                <PlacementSwitch
                  on={Boolean(selectedSubmission.isPublished)}
                  busy={busyId === selectedSubmission.id}
                  label="Global wall"
                  onToggle={() =>
                    handleWallAction(selectedSubmission, selectedSubmission.isPublished ? "UNPUBLISH_HOMEPAGE" : "PUBLISH_HOMEPAGE")
                  }
                />
              </span>
              <button type="button" onClick={() => setEditingSubmission(true)} className="btn btn-secondary">Edit</button>
            </>
          )}
        />
      )}
    </div>
  );
}
