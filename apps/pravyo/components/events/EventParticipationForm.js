"use client";

import { readJson } from "@/lib/client/readJson";
import { useState, useEffect, memo, useCallback } from "react";
import { Plus as FaPlus, Search as FaSearch } from "lucide-react";
import { useSession } from "next-auth/react";
import { gradeListContains, normalizeGradeValue } from "@/lib/academics/schoolGrades";
import AppDate from "@/components/common/AppDate";
import { isTeamEventLike } from "@/lib/events/eventParticipationFormat";
import { getRegistrationLockMessage } from "@pravyo/core/eventWorkflow";
import AlertBanner from "@/components/ui/AlertBanner";

function normalizeSchoolTeamBaseName(schoolName = "") {
  const cleaned = String(schoolName || "")
    .replace(/\bschool\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || "School";
}

function buildDefaultTeamName(schoolName = "", index = 0) {
  const base = `Team ${normalizeSchoolTeamBaseName(schoolName)}`.trim();
  return index > 0 ? `${base} ${index + 1}` : base;
}

function validateTeamDraft(team, { minTeamSize = 0, maxTeamSize = 0 } = {}) {
  const issues = [];
  const memberCount = Array.isArray(team?.studentIds) ? team.studentIds.length : 0;
  const teamName = String(team?.teamName || "").trim();
  const captainStudentId = String(team?.captainStudentId || "").trim();

  if (!teamName) issues.push("Missing team name");
  if (memberCount === 0) issues.push("No members selected");
  if (minTeamSize && memberCount < minTeamSize) {
    issues.push(`Needs at least ${minTeamSize} members`);
  }
  if (maxTeamSize && memberCount > maxTeamSize) {
    issues.push(`Allows at most ${maxTeamSize} members`);
  }
  if (!captainStudentId) {
    issues.push("Captain not selected");
  } else if (!team?.studentIds?.includes(captainStudentId)) {
    issues.push("Captain must be a selected member");
  }

  return {
    isValid: issues.length === 0,
    issues,
    memberCount,
  };
}

const STUDENT_STATUS_FILTERS = [
  { id: "all", label: "All" },
  { id: "UNREGISTERED", label: "Not joined" },
  { id: "REGISTERED", label: "Joined" },
];

const STATUS_LABELS = { PENDING: "Waiting", APPROVED: "Joined", ENROLLED: "Joined", REJECTED: "Taken off" };
const STATUS_TONES = { APPROVED: "badge-success", ENROLLED: "badge-success", REJECTED: "badge-neutral" };

const EventParticipationForm = memo(function EventParticipationForm({
  event,
  onSuccess,
  isEditing = false,
}) {
  const { data: session } = useSession();
  const [formData, setFormData] = useState({
    teamName: "",
    captainStudentId: "",
    selectedStudents: [],
    teams: [
      {
        teamName: "",
        captainStudentId: "",
        studentIds: [],
      },
    ],
  });

  const [students, setStudents] = useState([]);
  const [gradeFilter, setGradeFilter] = useState("all");
  const [sectionFilter, setSectionFilter] = useState("all");
  const [sectionsByGrade, setSectionsByGrade] = useState({});
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [grades, setGrades] = useState([]);
  const [activeTeamIndex, setActiveTeamIndex] = useState(0);
  const [savedParticipation, setSavedParticipation] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [interestedStudents, setInterestedStudents] = useState([]);
  const [interestedFilter, setInterestedFilter] = useState("all"); // all, pending, approved, rejected
  const isTeamEvent = isTeamEventLike(event);
  const minTeamSize = Number(event.minTeamSize || 0) || 0;
  const maxTeamSize = Number(event.maxTeamSize || 0) || 0;
  const schoolDisplayName =
    session?.user?.schoolName || session?.user?.name || "";
  const lockReason = getRegistrationLockMessage(event, "change team registration");
  const isEventLocked = Boolean(lockReason);

  const loadSchoolParticipationDetails = useCallback(async () => {
    try {
      const res = await fetch(`/api/events/${event._id}/participate`);
      if (res.ok) {
        const json = await readJson(res);
        const data = json.data || json;
        const requests = Array.isArray(data.requests) ? data.requests : [];
        const participation = data.participation || null;

        setInterestedStudents(requests);
        setSavedParticipation(participation?.myParticipation || null);

        setFormData((prev) => ({
          ...prev,
          selectedStudents: Array.isArray(participation?.myParticipation?.studentIds)
            ? participation.myParticipation.studentIds
            : prev.selectedStudents,
          teamName: participation?.myParticipation?.teamName || prev.teamName,
          captainStudentId:
            String(participation?.myParticipation?.captainStudent || "") ||
            prev.captainStudentId,
          teams:
            Array.isArray(participation?.myParticipation?.teams) &&
            participation.myParticipation.teams.length > 0
              ? participation.myParticipation.teams.map((team) => ({
                  teamName: team.teamName || "",
                  captainStudentId: String(team.captainStudent || ""),
                  studentIds: Array.isArray(team.memberIds) ? team.memberIds : [],
                }))
              : isTeamEvent
              ? [
                  {
                    teamName: buildDefaultTeamName(schoolDisplayName, 0),
                    captainStudentId: "",
                    studentIds: [],
                  },
                ]
              : prev.teams,
        }));
      } else {
        setInterestedStudents([]);
        setSavedParticipation(null);
      }
    } catch (error) {
      console.error("Error loading school participation details:", error);
      setInterestedStudents([]);
      setSavedParticipation(null);
    }
  }, [event._id, isTeamEvent, schoolDisplayName]);

  const loadGrades = useCallback(async () => {
    try {
      const res = await fetch("/api/school/grade-structure", {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await readJson(res);
        let fetchedGrades = json.grades || json.data?.grades || [];

        // Filter grades if event has restrictions
        if (event.eligibleGrades && event.eligibleGrades.length > 0) {
          fetchedGrades = fetchedGrades.filter((g) => {
            const gradeVal = g._id || g;
            return gradeListContains(event.eligibleGrades, gradeVal);
          });
        }

        setGrades(fetchedGrades);
      } else {
        setGrades([]);
      }
    } catch (error) {
      console.error("Error loading grades:", error);
      setGrades([]);
    }
  }, [event.eligibleGrades]);

  const loadStudents = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/students?page=1&limit=1000");
      if (res.ok) {
        const data = await readJson(res);
        setStudents(Array.isArray(data.students) ? data.students : []);
      } else {
        setStudents([]);
      }
    } catch (error) {
      console.error("Error loading students:", error);
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStudents();
    loadGrades();
    // Sections are configured per grade in the school dashboard.
    fetch("/api/school/sections", { cache: "no-store" })
      .then((res) => (res.ok ? readJson(res) : {}))
      .then((data) => setSectionsByGrade(Object.fromEntries((data?.sections || []).map((row) => [normalizeGradeValue(row.grade), row.sections || []]))))
      .catch(() => setSectionsByGrade({}));
  }, [loadGrades, loadStudents]);

  const sectionOptions = gradeFilter === "all" ? [] : sectionsByGrade[normalizeGradeValue(gradeFilter)] || [];

  useEffect(() => {
    if (session?.user?.role === "SCHOOL_ADMIN") {
      loadSchoolParticipationDetails();
    }
  }, [loadSchoolParticipationDetails, session?.user?.role]);

  useEffect(() => {
    if (!isTeamEvent || !schoolDisplayName) return;
    setFormData((prev) => {
      if (!Array.isArray(prev.teams) || prev.teams.length === 0) {
        return {
          ...prev,
          teams: [
            {
              teamName: buildDefaultTeamName(schoolDisplayName, 0),
              captainStudentId: "",
              studentIds: [],
            },
          ],
        };
      }

      const nextTeams = prev.teams.map((team, index) => {
        if (String(team.teamName || "").trim()) return team;
        return {
          ...team,
          teamName: buildDefaultTeamName(schoolDisplayName, index),
        };
      });

      return { ...prev, teams: nextTeams };
    });
  }, [isTeamEvent, schoolDisplayName]);

  const participationMap = new Map(
    interestedStudents
      .filter((r) => r.student?._id)
      .map((r) => [String(r.student._id), r])
  );

  const hasActiveEntries = interestedStudents.some((request) => ["PENDING", "APPROVED", "ENROLLED"].includes(request.status));
  const hasExistingParticipation = interestedStudents.some((request) =>
    ["PENDING", "APPROVED", "ENROLLED", "REJECTED"].includes(request.status)
  );

  const filteredStudents = students
    .filter((student) => {
      const request = participationMap.get(String(student._id));
      const requestStatus = String(request?.status || "").toUpperCase();

      const matchesSearch = student.name
        .toLowerCase()
        .includes(searchQuery.toLowerCase());

      const sGrade =
        student.grade &&
        (student.grade.name || student.grade._id || student.grade);

      // Check eligibility
      const isEligible =
        !event.eligibleGrades ||
        event.eligibleGrades.length === 0 ||
        gradeListContains(event.eligibleGrades, sGrade);

      if (!isEligible) return false;

      const matchesGrade =
        gradeFilter === "all" ||
        normalizeGradeValue(sGrade) === normalizeGradeValue(gradeFilter);

      const matchesStatus =
        interestedFilter === "all" ||
        (interestedFilter === "UNREGISTERED" && !request) ||
        (interestedFilter === "REGISTERED" &&
          request &&
          ["PENDING", "APPROVED", "ENROLLED"].includes(requestStatus));

      const matchesSection =
        gradeFilter === "all" || sectionFilter === "all" || student.section === sectionFilter;

      return matchesSearch && matchesGrade && matchesSection && matchesStatus;
    })
    .sort((a, b) => {
      // Sort selected students to the top
      const aSelected = formData.selectedStudents.includes(String(a._id));
      const bSelected = formData.selectedStudents.includes(String(b._id));
      if (aSelected && !bSelected) return -1;
      if (!aSelected && bSelected) return 1;
      return 0;
    });

  const visibleSelectedCount = filteredStudents.filter((student) =>
    formData.selectedStudents.includes(String(student._id))
  ).length;

  const activeTeam = formData.teams[activeTeamIndex] || {
    teamName: "",
    captainStudentId: "",
    studentIds: [],
  };
  const otherTeamStudentIds = new Set(
    (formData.teams || [])
      .filter((_, index) => index !== activeTeamIndex)
      .flatMap((team) => team.studentIds || [])
      .map((id) => String(id))
  );
  const totalSelectedTeamMembers = (formData.teams || []).reduce(
    (total, team) => total + (team.studentIds?.length || 0),
    0
  );
  const draftedTeams = isTeamEvent
    ? (formData.teams || []).filter(
        (team) =>
          String(team.teamName || "").trim() ||
          String(team.captainStudentId || "").trim() ||
          (team.studentIds || []).length > 0
      )
    : [];
  const teamValidationSummaries = draftedTeams.map((team) =>
    validateTeamDraft(team, { minTeamSize, maxTeamSize })
  );
  const validTeamCount = teamValidationSummaries.filter(
    (summary) => summary.isValid
  ).length;
  const invalidTeamCount = teamValidationSummaries.length - validTeamCount;
  const teamLimit = Number(event.maxParticipantsPerSchool || 0) || 0;
  const totalTeamCapacity = Number(event.maxParticipants || 0) || 0;
  const savedTeamCount = Number(savedParticipation?.teamCount || 0) || 0;
  const savedMemberCount = Number(savedParticipation?.studentCount || 0) || 0;
  const registeredAt = savedParticipation?.registeredAt
    ? new Date(savedParticipation.registeredAt)
    : null;
  const canSubmitTeamRegistration =
    !isEventLocked &&
    isTeamEvent &&
    draftedTeams.length > 0 &&
    invalidTeamCount === 0 &&
    draftedTeams.length === validTeamCount;
  const selectedParticipantCount = isTeamEvent
    ? totalSelectedTeamMembers
    : formData.selectedStudents.length;
  const activeSelectedCount = isTeamEvent
    ? activeTeam.studentIds.length
    : formData.selectedStudents.length;

  const handleStudentToggle = (studentId) => {
    if (isEventLocked) return;
    if (isTeamEvent) {
      if (otherTeamStudentIds.has(String(studentId))) return;
      setFormData((prev) => ({
        ...prev,
        teams: prev.teams.map((team, index) => {
          if (index !== activeTeamIndex) return team;
          const isRemoving = team.studentIds.includes(studentId);
          const nextStudentIds = isRemoving
            ? team.studentIds.filter((id) => id !== studentId)
            : [...team.studentIds, studentId];
          return {
            ...team,
            studentIds: nextStudentIds,
            captainStudentId:
              isRemoving && team.captainStudentId === studentId
                ? ""
                : team.captainStudentId,
          };
        }),
      }));
      return;
    }
    setFormData((prev) => {
      const isRemoving = prev.selectedStudents.includes(studentId);
      const nextSelectedStudents = isRemoving
        ? prev.selectedStudents.filter((id) => id !== studentId)
        : [...prev.selectedStudents, studentId];

      return {
        ...prev,
        selectedStudents: nextSelectedStudents,
        captainStudentId:
          isRemoving && prev.captainStudentId === studentId
            ? ""
            : prev.captainStudentId,
      };
    });
  };

  const handleSelectAll = (checked) => {
    if (isEventLocked) return;
    if (isTeamEvent) {
      const allowedVisibleStudents = filteredStudents
        .map((student) => String(student._id))
        .filter((id) => !otherTeamStudentIds.has(id));
      setFormData((prev) => ({
        ...prev,
        teams: prev.teams.map((team, index) => {
          if (index !== activeTeamIndex) return team;
          return {
            ...team,
            studentIds: checked
              ? [...new Set([...(team.studentIds || []), ...allowedVisibleStudents])]
              : (team.studentIds || []).filter(
                  (id) => !allowedVisibleStudents.includes(String(id))
                ),
          };
        }),
      }));
      return;
    }
    if (checked) {
      setFormData((prev) => ({
        ...prev,
        selectedStudents: [
          ...new Set([
            ...prev.selectedStudents,
            ...filteredStudents.map((s) => String(s._id)),
          ]),
        ],
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        selectedStudents: prev.selectedStudents.filter(
          (id) => !filteredStudents.some((student) => String(student._id) === id)
        ),
      }));
    }
  };

  const showRegistrationError = (message) => {
    setFeedback({
      type: "error",
      title: "Registration needs attention",
      message,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback(null);
    if (isEventLocked) {
      showRegistrationError(
        lockReason || "Registration changes are locked for this event."
      );
      return;
    }
    if (!isTeamEvent && formData.selectedStudents.length === 0) {
      showRegistrationError("Please select at least one student.");
      return;
    }
    if (isTeamEvent) {
      const teams = (formData.teams || []).filter(
        (team) => team.teamName.trim() || team.studentIds.length > 0
      );
      if (teams.length === 0) {
        showRegistrationError("Please create at least one team.");
        return;
      }

      const seenStudents = new Set();
      for (const team of teams) {
        if (!team.teamName.trim()) {
          showRegistrationError("Each team must have a team name.");
          return;
        }
        if (!team.captainStudentId) {
          showRegistrationError(`Please select a captain for ${team.teamName}.`);
          return;
        }
        if (!team.studentIds.includes(team.captainStudentId)) {
          showRegistrationError(
            `Captain for ${team.teamName} must be one of its selected members.`
          );
          return;
        }
        if (team.studentIds.length === 0) {
          showRegistrationError(`Please select at least one member for ${team.teamName}.`);
          return;
        }
        if (minTeamSize && team.studentIds.length < minTeamSize) {
          showRegistrationError(`${team.teamName} requires at least ${minTeamSize} members.`);
          return;
        }
        if (maxTeamSize && team.studentIds.length > maxTeamSize) {
          showRegistrationError(`${team.teamName} allows at most ${maxTeamSize} members.`);
          return;
        }
        for (const studentId of team.studentIds) {
          if (seenStudents.has(studentId)) {
            showRegistrationError("A student cannot be added to more than one team.");
            return;
          }
          seenStudents.add(studentId);
        }
      }
    }

    try {
      setSubmitting(true);
      const method =
        session?.user?.role === "SCHOOL_ADMIN" && hasExistingParticipation
          ? "PUT"
          : "POST";
      const res = await fetch(`/api/events/${event._id}/participate`, {
        method: method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          teamName: formData.teamName,
          captainStudentId: formData.captainStudentId,
          studentIds: formData.selectedStudents,
          knownStudentIds: interestedStudents
            .filter((entry) => entry.status !== "REJECTED" && entry.student?._id)
            .map((entry) => String(entry.student._id)),
          teams: isTeamEvent
            ? formData.teams.map((team) => ({
                teamName: team.teamName,
                captainStudentId: team.captainStudentId,
                studentIds: team.studentIds,
              }))
            : undefined,
        }),
      });

      if (res.ok) {
        setFeedback({
          type: "success",
          title: isEditing ? "Registration updated" : "Registration submitted",
          message: isTeamEvent
            ? "Team registration has been saved for this event."
            : "Selected students have been submitted for this event.",
        });
        onSuccess?.();
      } else {
        const data = await res.json().catch(() => ({}));
        showRegistrationError(
          data.message || "Error submitting participation request."
        );
      }
    } catch (error) {
      console.error("Error:", error);
      showRegistrationError("Error submitting request. Please retry.");
    } finally {
      setSubmitting(false);
    }
  };

  const chosenIds = isTeamEvent ? activeTeam.studentIds.map(String) : formData.selectedStudents.map(String);
  const pickable = filteredStudents.filter((student) => !isTeamEvent || !otherTeamStudentIds.has(String(student._id)));
  const allShownChosen = pickable.length > 0 && pickable.every((student) => chosenIds.includes(String(student._id)));
  const teamSizeText =
    minTeamSize && maxTeamSize
      ? `${minTeamSize} to ${maxTeamSize} members in a team.`
      : minTeamSize
        ? `At least ${minTeamSize} members in a team.`
        : maxTeamSize
          ? `At most ${maxTeamSize} members in a team.`
          : "";

  const updateActiveTeam = (change) =>
    setFormData((prev) => ({
      ...prev,
      teams: prev.teams.map((team, index) => (index === activeTeamIndex ? { ...team, ...change } : team)),
    }));

  const addTeam = () => {
    setFormData((prev) => ({
      ...prev,
      teams: [
        ...prev.teams,
        { teamName: buildDefaultTeamName(schoolDisplayName, prev.teams.length), captainStudentId: "", studentIds: [] },
      ],
    }));
    setActiveTeamIndex((formData.teams || []).length);
  };

  const removeActiveTeam = () => {
    setFormData((prev) => ({ ...prev, teams: prev.teams.filter((_, index) => index !== activeTeamIndex) }));
    setActiveTeamIndex((index) => Math.max(0, index - 1));
  };

  const clearAll = () => {
    setFormData({
      teamName: "",
      captainStudentId: "",
      selectedStudents: [],
      teams: [
        {
          teamName: isTeamEvent ? buildDefaultTeamName(schoolDisplayName, 0) : "",
          captainStudentId: "",
          studentIds: [],
        },
      ],
    });
    setActiveTeamIndex(0);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {feedback && <AlertBanner type={feedback.type} title={feedback.title} message={feedback.message} />}

      {isEventLocked && (
        <p className="rounded-control bg-warning-soft px-3 py-2.5 text-sm font-medium text-warning">{lockReason}</p>
      )}

      {savedParticipation && registeredAt && (
        <p className="text-sm text-muted">
          Last saved <AppDate value={registeredAt} mode="dateTime" />
          {savedTeamCount > 0 ? `: ${savedTeamCount} team${savedTeamCount === 1 ? "" : "s"}, ${savedMemberCount} members.` : "."}
        </p>
      )}

      {isTeamEvent && (
        <section>
          <div className="mb-2 flex items-center justify-between gap-3">
            <h3>Teams</h3>
            <button type="button" disabled={isEventLocked} onClick={addTeam} className="btn btn-secondary btn-sm">
              <FaPlus aria-hidden /> Add team
            </button>
          </div>
          <p className="mb-3 text-sm text-muted">
            {teamSizeText} {teamLimit > 0 && `Your school can send up to ${teamLimit} team${teamLimit === 1 ? "" : "s"}.`}
          </p>
          <ul className="m-0 grid list-none gap-2 p-0">
            {(formData.teams || []).map((team, index) => {
              const summary = validateTeamDraft(team, { minTeamSize, maxTeamSize });
              const on = index === activeTeamIndex;
              return (
                <li key={index} className={`rounded-card border ${on ? "border-brand" : "border-line"}`}>
                  <button
                    type="button"
                    aria-expanded={on}
                    onClick={() => setActiveTeamIndex(index)}
                    className="flex min-h-13 w-full items-center justify-between gap-3 px-3 py-2 text-left"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-ink">{team.teamName || `Team ${index + 1}`}</span>
                      <span className="block text-xs text-muted">
                        {team.studentIds.length} member{team.studentIds.length === 1 ? "" : "s"}
                      </span>
                    </span>
                    <span className={`badge ${summary.isValid ? "badge-success" : "badge-warning"}`}>
                      {summary.isValid ? "Ready" : "Not ready"}
                    </span>
                  </button>
                  {on && (
                    <div className="grid gap-3 border-t border-line p-3 sm:grid-cols-2">
                      <div>
                        <label className="label" htmlFor="team-name">Team name</label>
                        <input
                          id="team-name"
                          type="text"
                          value={team.teamName}
                          disabled={isEventLocked}
                          onChange={(e) => updateActiveTeam({ teamName: e.target.value })}
                          className="input w-full"
                        />
                      </div>
                      <div>
                        <label className="label" htmlFor="team-captain">Captain</label>
                        <select
                          id="team-captain"
                          value={team.captainStudentId}
                          disabled={isEventLocked || team.studentIds.length === 0}
                          onChange={(e) => updateActiveTeam({ captainStudentId: e.target.value })}
                          className="input w-full"
                        >
                          <option value="">{team.studentIds.length ? "Choose the captain" : "Tick members first"}</option>
                          {team.studentIds.map((studentId) => (
                            <option key={studentId} value={studentId}>
                              {students.find((student) => String(student._id) === String(studentId))?.name || "Chosen student"}
                            </option>
                          ))}
                        </select>
                      </div>
                      {!summary.isValid && (
                        <p className="text-sm text-warning sm:col-span-2">Still to do: {summary.issues.join(", ")}.</p>
                      )}
                      {formData.teams.length > 1 && (
                        <button type="button" disabled={isEventLocked} onClick={removeActiveTeam} className="btn btn-soft-danger btn-sm justify-self-start">
                          Remove this team
                        </button>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section>
        <h3 className="mb-2">{isTeamEvent ? `Members of ${activeTeam.teamName || "this team"}` : "Students"}</h3>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-[minmax(0,1fr)_10rem_10rem]">
          <div className="relative col-span-2 md:col-span-1">
            <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input
              type="search"
              placeholder="Search a student"
              aria-label="Search a student"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
              className="input w-full pl-11"
            />
          </div>
          <select
            value={gradeFilter}
            onChange={(e) => { setGradeFilter(e.target.value); setSectionFilter("all"); }}
            className={`input ${sectionOptions.length ? "" : "max-md:col-span-2"}`}
            aria-label="Grade"
          >
            <option value="all">All grades</option>
            {(Array.isArray(grades) ? grades : []).map((grade) => (
              <option key={grade._id || grade} value={grade._id || grade}>{grade.name || grade}</option>
            ))}
          </select>
          {sectionOptions.length > 0 && (
            <select value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)} className="input" aria-label="Section">
              <option value="all">All sections</option>
              {sectionOptions.map((section) => <option key={section} value={section}>{section}</option>)}
            </select>
          )}
        </div>
        <div className="tabs tabs-fill mt-2" role="group" aria-label="Show">
          {STUDENT_STATUS_FILTERS.map((filter) => (
            <button
              key={filter.id}
              type="button"
              aria-pressed={interestedFilter === filter.id}
              onClick={() => setInterestedFilter(filter.id)}
              className={`tab ${interestedFilter === filter.id ? "is-active" : ""}`}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <div className="mt-3 overflow-hidden rounded-card border border-line">
          {loading ? (
            <p className="p-4 text-center text-sm text-muted">Loading students...</p>
          ) : filteredStudents.length === 0 ? (
            <p className="p-4 text-center text-sm text-muted">
              No student found. Clear the search, or check which grades can join this event.
            </p>
          ) : (
            <>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 border-b border-line bg-surface-2 px-3 text-sm font-semibold text-ink">
                <input
                  type="checkbox"
                  disabled={isEventLocked || pickable.length === 0}
                  checked={allShownChosen}
                  onChange={(e) => handleSelectAll(e.target.checked)}
                />
                <span className="flex-1">All {pickable.length} shown</span>
                <span className="font-normal text-muted">{chosenIds.length} chosen</span>
              </label>
              <ul className="m-0 list-none divide-y divide-line p-0 lg:max-h-[30rem] lg:overflow-y-auto">
                {filteredStudents.map((student) => {
                  const id = String(student._id);
                  const chosen = chosenIds.includes(id);
                  const elsewhere = isTeamEvent && otherTeamStudentIds.has(id);
                  const status = participationMap.get(id)?.status;
                  const otherTeam = elsewhere
                    ? (formData.teams || []).find((team, index) => index !== activeTeamIndex && team.studentIds.map(String).includes(id))
                        ?.teamName || "another team"
                    : "";
                  return (
                    <li key={id}>
                      <label className={`flex min-h-13 items-center gap-3 px-3 py-2 ${chosen ? "bg-brand-soft" : ""} ${elsewhere ? "opacity-60" : "cursor-pointer"}`}>
                        <input
                          type="checkbox"
                          disabled={isEventLocked || elsewhere}
                          checked={chosen}
                          onChange={() => handleStudentToggle(id)}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-ink">{student.name}</span>
                          <span className="block truncate text-xs text-muted">
                            {student.grade}{student.rollNumber ? `, roll ${student.rollNumber}` : ""}
                            {elsewhere && `, in ${otherTeam}`}
                          </span>
                        </span>
                        {status && (
                          <span className={`badge ${STATUS_TONES[status] || "badge-warning"}`}>{STATUS_LABELS[status] || status}</span>
                        )}
                      </label>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </section>

      <div className="action-bar lg:border-t lg:border-line lg:pt-4">
        <button type="button" disabled={isEventLocked || selectedParticipantCount === 0} onClick={clearAll} className="btn btn-secondary">
          Clear
        </button>
        <button
          type="submit"
          disabled={
            submitting ||
            isEventLocked ||
            (isTeamEvent ? totalSelectedTeamMembers === 0 || !canSubmitTeamRegistration : formData.selectedStudents.length === 0 && !hasActiveEntries)
          }
          className="btn btn-primary max-lg:flex-1"
        >
          {submitting
            ? "Saving..."
            : session?.user?.role === "STUDENT"
              ? "Confirm"
              : isTeamEvent
                ? `Save ${draftedTeams.length} team${draftedTeams.length === 1 ? "" : "s"}`
                : `Save ${selectedParticipantCount} student${selectedParticipantCount === 1 ? "" : "s"}`}
        </button>
      </div>
    </form>
  );
});

export default EventParticipationForm;
