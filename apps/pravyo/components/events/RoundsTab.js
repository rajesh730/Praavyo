"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect starts async round data loading. */

import { participantSchoolName } from "@pravyo/core/independentStudents";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import { Bell as FaBell, CircleCheck as FaCheckCircle, SquarePen as FaEdit, Ellipsis as FaEllipsisH, Play as FaPlay, Plus as FaPlus, Save as FaSave, Search as FaSearch, Trash2 as FaTrash, Trophy as FaTrophy } from "lucide-react";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Spinner from "@/components/ui/Spinner";
import AppDate from "@/components/common/AppDate";
import DatePickerField from "@pravyo/cas/components/ui/DatePickerField";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { askConfirm } from "@pravyo/ui/dialogs";
import { eventTimeText } from "@/lib/events/eventWhen";
import { getEventStartState } from "@/lib/events/eventStartRules";

const NON_FINAL_STATUS_BUTTONS = [
  { value: "SELECTED", label: "Selected" },
  { value: "NOT_SELECTED", label: "Took part" },
  { value: "DISQUALIFIED", label: "Disqualified" },
  { value: "NOT_ATTEMPTED", label: "Not Attempted" },
];

const FINAL_STATUS_BUTTONS = [
  { value: "WINNER", label: "Winner" },
  { value: "RUNNER_UP", label: "1st Runner Up" },
  { value: "THIRD_PLACE", label: "2nd Runner Up" },
  { value: "FINALIST", label: "Finalist" },
  { value: "NOT_SELECTED", label: "Took part" },
  { value: "DISQUALIFIED", label: "Disqualified" },
  { value: "NOT_ATTEMPTED", label: "Not Attempted" },
];

const EMPTY_ROUND_FORM = {
  title: "",
  isFinal: false,
  date: "",
  startTime: "",
  endTime: "",
  location: "",
};

// Everyone starts as Not Attempted; nobody has decided until someone marks them.
const isUnmarked = (entry) => (entry.status || "NOT_ATTEMPTED") === "NOT_ATTEMPTED" && !entry.updatedBy;
const entryKey = (entry) => String(entry.teamKey || entry.student?._id || entry.student || entry._id);

/** Entries nobody has marked in any round: they would get no certificate. */
function countNeverMarked(rounds) {
  const marked = new Map();
  rounds.forEach((round) => (round.participants || []).forEach((entry) => {
    const key = entryKey(entry);
    marked.set(key, Boolean(marked.get(key)) || !isUnmarked(entry));
  }));
  return [...marked.values()].filter((value) => !value).length;
}

function label(value) {
  if (value === "RUNNER_UP") return "1st Runner Up";
  if (value === "THIRD_PLACE") return "2nd Runner Up";
  if (value === "NOT_ATTEMPTED") return "Not Attempted";
  if (value === "NOT_SELECTED") return "Took part";
  if (value === "SHORTLIST_PUBLISHED") return "Shortlist Published";
  return String(value || "").replaceAll("_", " ");
}

function buildRoundForm(round) {
  return {
    title: round?.title || "",
    isFinal: Boolean(round?.roundType === "FINAL" || round?.isFinal),
    date: round?.date ? String(round.date).slice(0, 10) : "",
    startTime: round?.startTime || "",
    endTime: round?.endTime || "",
    location: round?.location || "",
  };
}

function isFinalRoundRecord(round) {
  return round?.roundType === "FINAL" || Boolean(round?.isFinal);
}

function summarizeTeamRoundParticipant(participant) {
  const members = Array.isArray(participant?.members) ? participant.members : [];
  return {
    schoolName:
      participant?.school?.schoolName || participant?.school?.name || "School",
    teamName: participant?.teamName || "School Team",
    captainName:
      participant?.captainStudent?.name || members[0]?.name || "Not set",
    members,
    memberCount: participant?.memberCount || members.length || 0,
  };
}

export default function RoundsTab({
  event,
  requests = [],
  readOnly = false,
  // A school taking part in another host's event reads only its own students.
  ownStudentsOnly = false,
  onCompetitionClosed,
  onEventStarted,
  onAddNotice,
}) {
  const eventId = event.id || event._id;
  const isTeamEvent =
    String(event?.participationFormat || "INDIVIDUAL").toUpperCase() === "TEAM";
  const competitionLocked = Boolean(
    event?.resultsPublished || event?.lifecycleStatus === "COMPLETED"
  );
  const { calendar } = useCalendarPreference();
  const [rounds, setRounds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [selectedRoundId, setSelectedRoundId] = useState("");
  const [participantFilter, setParticipantFilter] = useRememberedState(`rounds:${eventId}:participants`, "all");
  const [searchTerm, setSearchTerm] = useRememberedState(`rounds:${eventId}:search`, "");
  const [gradeFilter, setGradeFilter] = useRememberedState(`rounds:${eventId}:grade`, "all");
  const [roundModalOpen, setRoundModalOpen] = useState(false);
  const [editingRoundId, setEditingRoundId] = useState("");
  const [roundForm, setRoundForm] = useState(EMPTY_ROUND_FORM);
  const [busyKey, setBusyKey] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [openRoundMenuId, setOpenRoundMenuId] = useState("");
  const startState = useMemo(
    () => getEventStartState(event, requests),
    [event, requests]
  );

  const fetchRounds = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/events/${eventId}/rounds${ownStudentsOnly ? "/school" : ""}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Failed to load rounds.");
      }
      const nextRounds = Array.isArray(data.rounds) ? data.rounds : [];
      setRounds(nextRounds);
      setSelectedRoundId((current) =>
        current && nextRounds.some((round) => round._id === current)
          ? current
          : nextRounds[nextRounds.length - 1]?._id || ""
      );
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }, [eventId, ownStudentsOnly]);

  useEffect(() => {
    fetchRounds();
  }, [fetchRounds]);

  useEffect(() => {
    if (!openRoundMenuId) return undefined;
    const closeMenu = (event) => {
      if (!event.target.closest("[data-round-action-menu]")) {
        setOpenRoundMenuId("");
      }
    };
    document.addEventListener("pointerdown", closeMenu);
    return () => document.removeEventListener("pointerdown", closeMenu);
  }, [openRoundMenuId]);

  const selectedRound =
    rounds.find((round) => round._id === selectedRoundId) || rounds[0] || null;
  const isFinalRound = isFinalRoundRecord(selectedRound);
  const latestRound = rounds[rounds.length - 1] || null;
  const isLatestRound =
    selectedRound && latestRound
      ? String(selectedRound._id) === String(latestRound._id)
      : false;
  const statusButtons = isFinalRound ? FINAL_STATUS_BUTTONS : NON_FINAL_STATUS_BUTTONS;

  const selectedCount = useMemo(
    () =>
      (selectedRound?.participants || []).filter(
        (participant) => participant.status === "SELECTED"
      ).length,
    [selectedRound]
  );

  const gradeOptions = useMemo(() => {
    if (isTeamEvent) return [];
    const grades = new Set();
    (selectedRound?.participants || []).forEach((participant) => {
      const grade = participant.student?.grade;
      if (grade) grades.add(String(grade));
    });
    return Array.from(grades).sort((a, b) => {
      const numA = parseInt(a, 10);
      const numB = parseInt(b, 10);
      if (!Number.isNaN(numA) && !Number.isNaN(numB)) return numA - numB;
      return a.localeCompare(b);
    });
  }, [isTeamEvent, selectedRound]);

  const visibleParticipants = useMemo(() => {
    let participants = selectedRound?.participants || [];
    if (participantFilter === "selected" && !isFinalRound) {
      participants = participants.filter(
        (participant) => participant.status === "SELECTED"
      );
    }
    if (!isTeamEvent && gradeFilter !== "all") {
      participants = participants.filter(
        (participant) => String(participant.student?.grade || "") === gradeFilter
      );
    }
    const term = searchTerm.trim().toLowerCase();
    if (term) {
      participants = participants.filter((participant) => {
        const name = isTeamEvent
          ? participant.teamName || ""
          : participant.student?.name || "";
        const schoolName = participantSchoolName(participant.school);
        return (
          name.toLowerCase().includes(term) ||
          schoolName.toLowerCase().includes(term)
        );
      });
    }
    return participants;
  }, [participantFilter, selectedRound, isFinalRound, isTeamEvent, gradeFilter, searchTerm]);

  const roundMetrics = useMemo(() => {
    const participants = selectedRound?.participants || [];
    return {
      total: participants.length,
      selected: participants.filter((participant) => participant.status === "SELECTED")
        .length,
      winners: participants.filter((participant) => participant.status === "WINNER")
        .length,
      runnerUps: participants.filter((participant) => participant.status === "RUNNER_UP")
        .length,
      thirdPlaces: participants.filter(
        (participant) => participant.status === "THIRD_PLACE"
      ).length,
      finalists: participants.filter((participant) => participant.status === "FINALIST")
        .length,
      notMarked: participants.filter(isUnmarked).length,
    };
  }, [selectedRound]);

  const openCreateRound = () => {
    if (competitionLocked) return;
    setEditingRoundId("");
    setRoundForm(EMPTY_ROUND_FORM);
    setRoundModalOpen(true);
  };

  const startEvent = async () => {
    if (!startState.canStart || competitionLocked) {
      setMessage(startState.reason || "This event cannot be started yet.");
      return;
    }

    try {
      setBusyKey("start-event");
      const res = await fetch(`/api/events/${eventId}/start-competition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Failed to start event.");
      }
      setMessage(data.message || "Event started. Round 1 is ready.");
      await fetchRounds();
      await onEventStarted?.();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusyKey("");
    }
  };

  const openEditRound = (round) => {
    if (competitionLocked) return;
    setEditingRoundId(round._id);
    setRoundForm(buildRoundForm(round));
    setRoundModalOpen(true);
  };

  const saveRound = async (e) => {
    e.preventDefault();
    try {
      setBusyKey("round-save");
      const url = editingRoundId
        ? `/api/events/${eventId}/rounds/${editingRoundId}`
        : `/api/events/${eventId}/rounds`;
      const method = editingRoundId ? "PATCH" : "POST";
      const payload = {
        title: roundForm.title,
        isFinal: Boolean(roundForm.isFinal),
        date: roundForm.date || null,
        startTime: roundForm.startTime,
        endTime: roundForm.endTime,
        location: roundForm.location,
      };
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Failed to save round.");
      }
      setRoundModalOpen(false);
      setMessage(data.message || "Round saved.");
      await fetchRounds();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusyKey("");
    }
  };

  const deleteRound = async (roundId) => {
    if (competitionLocked) return;
    try {
      setBusyKey(`delete-${roundId}`);
      const res = await fetch(`/api/events/${eventId}/rounds/${roundId}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Failed to delete round.");
      }
      setMessage(data.message || "Round deleted.");
      setDeleteTarget(null);
      await fetchRounds();
    } catch (error) {
      setMessage(error.message);
      setDeleteTarget(null);
    } finally {
      setBusyKey("");
    }
  };

  const updateParticipantStatus = async (participant, status) => {
    if (!selectedRound || competitionLocked) return;
    const actionKey = participant.teamKey || participant._id;
    const payload =
      isTeamEvent && Array.isArray(participant.participantIds)
        ? { participantIds: participant.participantIds, status }
        : { participantId: participant._id, status };
    try {
      setBusyKey(`participant-${actionKey}`);
      const res = await fetch(
        `/api/events/${eventId}/rounds/${selectedRound._id}/participants`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.message ||
            `Failed to update ${isTeamEvent ? "team" : "participant"}.`
        );
      }
      await fetchRounds();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusyKey("");
    }
  };

  const markRestAsTookPart = async () => {
    const participantIds = (selectedRound?.participants || [])
      .filter(isUnmarked)
      .flatMap((entry) => (Array.isArray(entry.participantIds) ? entry.participantIds : [entry._id]));
    if (!participantIds.length || competitionLocked) return;
    try {
      setBusyKey("mark-rest");
      const res = await fetch(`/api/events/${eventId}/rounds/${selectedRound._id}/participants`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ participantIds, status: "NOT_SELECTED" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || "Could not mark them.");
      await fetchRounds();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusyKey("");
    }
  };

  const moveSelected = async (target) => {
    if (!selectedRound || competitionLocked) return;
    if (selectedCount === 0) {
      setMessage(
        `Mark ${isTeamEvent ? "teams" : "participants"} as Selected first.`
      );
      return;
    }

    try {
      setBusyKey(`advance-${target}-${selectedRound._id}`);
      const res = await fetch(`/api/events/${eventId}/rounds/${selectedRound._id}/advance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.message ||
            `Failed to move selected ${isTeamEvent ? "teams" : "participants"}.`
        );
      }
      if (data.roundId) {
        setSelectedRoundId(String(data.roundId));
      }
      setMessage(data.message || "Participants moved.");
      await fetchRounds();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusyKey("");
    }
  };

  const finalizeResults = async () => {
    if (!selectedRound) return;
    const neverMarked = countNeverMarked(rounds);
    if (
      neverMarked > 0 &&
      !(await askConfirm({
        title: `${neverMarked} ${isTeamEvent ? (neverMarked === 1 ? "team is" : "teams are") : neverMarked === 1 ? "student is" : "students are"} not marked`,
        message: "They get no certificate. Mark them in Round 1 if they took part.",
        confirmLabel: "Finish anyway",
      }))
    ) return;
    try {
      setBusyKey(`close-${selectedRound._id}`);
      // Prepare a results draft (certificate previews) instead of publishing
      // directly. Publishing — which issues certificates and notifies students —
      // happens as a deliberate second step in the Results & Certificates tab.
      const res = await fetch(`/api/events/${eventId}/results`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resultsPublished: false,
          publishPublicly: false,
          confirmPublish: false,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.message || "Failed to prepare results.");
      }
      setMessage(
        "Results draft prepared. Review the placements and publish them in the Results & Certificates tab."
      );
      await onCompetitionClosed?.();
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusyKey("");
    }
  };

  return (
    <div className="space-y-4">
      {message && (
        <p role="status" className="rounded-control bg-brand-soft px-3 py-2.5 text-sm font-medium text-brand-strong">{message}</p>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2>Rounds</h2>
          {!competitionLocked && !readOnly && (startState.mode === "STARTED" || rounds.length > 0) && (
            <button type="button" onClick={openCreateRound} className="btn btn-secondary btn-sm">
              <FaPlus aria-hidden /> Add round
            </button>
          )}
        </div>
        {competitionLocked && (
          <p className="mb-3 rounded-control bg-success-soft px-3 py-2.5 text-sm font-medium text-success">
            This competition is finished, so its rounds cannot change. See the Results tab for the winners.
          </p>
        )}

        {loading ? (
          <p className="py-6 text-center text-sm text-muted">Loading rounds...</p>
        ) : rounds.length === 0 ? (
          <div className="rounded-card border border-line p-5 text-center">
            <p className="font-semibold text-ink">The event has not started</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted">
              {readOnly
                ? "Rounds appear here once it starts."
                : startState.canStart
                  ? `${startState.entryCount} ${startState.unitLabel} ready. Starting makes Round 1 and closes the list, so check the names first.`
                  : startState.reason}
            </p>
            {!competitionLocked && !readOnly && startState.mode !== "STARTED" && (
              <button
                type="button"
                onClick={startEvent}
                disabled={!startState.canStart || busyKey === "start-event"}
                aria-busy={busyKey === "start-event"}
                className="btn btn-primary mt-4"
              >
                {busyKey === "start-event" ? <Spinner /> : <FaPlay aria-hidden />}
                {busyKey === "start-event" ? "Starting..." : "Start the event"}
              </button>
            )}
          </div>
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {rounds.map((round, index) => {
              const on = String(selectedRoundId) === String(round._id);
              const entries = (round.participants || []).length;
              const chosen = (round.participants || []).filter((participant) => participant.status === "SELECTED").length;
              const final = isFinalRoundRecord(round);
              return (
                <li key={String(round?._id || `${round?.roundNumber ?? "round"}-${index}`)}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => setSelectedRoundId(String(round._id))}
                    className={`flex w-full items-center gap-3 rounded-card border p-3 text-left ${on ? "border-brand bg-brand-soft" : "border-line bg-surface hover:bg-surface-2"}`}
                  >
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full font-semibold ${on ? "bg-brand text-white" : "bg-surface-2 text-ink"}`}>
                      {final ? <FaTrophy aria-label="Final" size={18} /> : round.roundNumber}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{round.title}</span>
                      <span className="block truncate text-xs text-muted">
                        {entries} {isTeamEvent ? (entries === 1 ? "team" : "teams") : entries === 1 ? "student" : "students"}
                        {final ? ", final" : `, ${chosen} selected`}
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {round.date && <><AppDate value={round.date} />{eventTimeText(round) && `, ${eventTimeText(round)}`}, </>}{label(round.status).toLowerCase()}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {selectedRound && (
        <section className="border-t border-line pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="break-words">{selectedRound.title}</h2>
              <p className="mt-0.5 text-sm text-muted">
                {isFinalRound
                  ? `${roundMetrics.winners + roundMetrics.runnerUps + roundMetrics.thirdPlaces + roundMetrics.finalists} of ${roundMetrics.total} given a place`
                  : `${roundMetrics.selected} of ${roundMetrics.total} selected so far`}
              </p>
              {(selectedRound.date || eventTimeText(selectedRound) || selectedRound.location) && (
                <p className="mt-0.5 break-words text-sm font-medium text-ink">
                  {selectedRound.date && <AppDate value={selectedRound.date} />}
                  {[eventTimeText(selectedRound), selectedRound.location].filter(Boolean).map((part, index) => `${index || selectedRound.date ? ", " : ""}${part}`)}
                </p>
              )}
            </div>
            {!readOnly && (
              <div className="relative shrink-0" data-round-action-menu>
                <button
                  type="button"
                  onClick={() => setOpenRoundMenuId((current) => (current === String(selectedRound._id) ? "" : String(selectedRound._id)))}
                  disabled={competitionLocked}
                  className="btn btn-secondary btn-icon"
                  aria-label="More for this round"
                  aria-haspopup="menu"
                  aria-expanded={openRoundMenuId === String(selectedRound._id)}
                >
                  <FaEllipsisH aria-hidden />
                </button>
                {openRoundMenuId === String(selectedRound._id) && (
                  <div role="menu" className="card absolute right-0 top-12 z-20 w-48 overflow-hidden py-1 shadow-pop">
                    <button type="button" role="menuitem" onClick={() => { setOpenRoundMenuId(""); onAddNotice?.(selectedRound); }} className="flex min-h-11 w-full items-center gap-2 px-3 text-left text-sm font-medium text-ink hover:bg-surface-2">
                      <FaBell aria-hidden /> Send a notice
                    </button>
                    <button type="button" role="menuitem" onClick={() => { setOpenRoundMenuId(""); openEditRound(selectedRound); }} className="flex min-h-11 w-full items-center gap-2 px-3 text-left text-sm font-medium text-ink hover:bg-surface-2">
                      <FaEdit aria-hidden /> Edit round
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      disabled={busyKey === `delete-${selectedRound._id}`}
                      onClick={() => { setOpenRoundMenuId(""); setDeleteTarget(selectedRound); }}
                      className="flex min-h-11 w-full items-center gap-2 px-3 text-left text-sm font-medium text-danger hover:bg-danger-soft"
                    >
                      <FaTrash aria-hidden /> Delete round
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {!isFinalRound && (
          <div className="tabs tabs-fill mt-3" role="group" aria-label="Show">
            {[["all", `All (${roundMetrics.total})`], ["selected", `Selected (${selectedCount})`]].map(([id, name]) => (
              <button
                key={id}
                type="button"
                aria-pressed={participantFilter === id}
                onClick={() => setParticipantFilter(id)}
                className={`tab ${participantFilter === id ? "is-active" : ""}`}
              >
                {name}
              </button>
            ))}
          </div>
          )}

          <div className="mt-3 flex gap-2">
            <div className="relative min-w-0 flex-1">
              <FaSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={isTeamEvent ? "Search team or school" : "Search student or school"}
                aria-label="Search"
                className="input w-full pl-11"
              />
            </div>
            {!isTeamEvent && gradeOptions.length > 0 && (
              <select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="input w-32 shrink-0 sm:w-48" aria-label="Grade">
                <option value="all">All grades</option>
                {gradeOptions.map((grade) => (
                  <option key={grade} value={grade}>{/^\d+$/.test(grade) ? `Grade ${grade}` : grade}</option>
                ))}
              </select>
            )}
          </div>

          {!readOnly && !competitionLocked && roundMetrics.notMarked > 0 && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-control bg-warning-soft px-3 py-2">
              <p className="text-sm font-medium text-warning">{roundMetrics.notMarked} not marked yet. Not marked means no certificate.</p>
              <button type="button" onClick={markRestAsTookPart} disabled={busyKey === "mark-rest"} className="btn btn-secondary btn-sm">
                {busyKey === "mark-rest" ? "Saving..." : "Mark the rest as Took part"}
              </button>
            </div>
          )}

          {visibleParticipants.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">
              No {isTeamEvent ? "teams" : "students"} to show.
              {(searchTerm || gradeFilter !== "all") && (
                <button type="button" onClick={() => { setSearchTerm(""); setGradeFilter("all"); }} className="btn btn-ghost btn-sm ml-2">
                  Clear search
                </button>
              )}
            </p>
          ) : (
            <ul className="m-0 mt-3 list-none divide-y divide-line rounded-card border border-line p-0">
              {visibleParticipants.map((participant) => {
                const team = isTeamEvent ? summarizeTeamRoundParticipant(participant) : null;
                const school = team ? team.schoolName : participantSchoolName(participant.school);
                const key = String(
                  participant._id || participant.student?._id || participant.student || `${participant.school?._id || participant.school}-${participant.student?.name || "student"}`
                );
                const busy = busyKey === `participant-${participant.teamKey || participant._id}`;
                return (
                  <li key={key} className="grid gap-2 p-3 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center xl:gap-4">
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-ink">{team ? team.teamName : participant.student?.name || "Student"}</p>
                      <p className="break-words text-sm text-muted">
                        {team ? `Captain ${team.captainName}` : participant.student?.grade || "No grade"}, {school}
                      </p>
                      {participant.student?.parentPhone && (
                        <p className="break-words text-sm text-muted">
                          Parent&apos;s phone: <a href={`tel:${participant.student.parentPhone.replace(/[^\d+]/g, "")}`} className="font-semibold text-brand hover:underline">{participant.student.parentPhone}</a>
                        </p>
                      )}
                      {team && (
                        <p className="mt-0.5 break-words text-sm text-muted">
                          {team.memberCount} member{team.memberCount === 1 ? "" : "s"}
                          {team.members.length > 0 && `: ${team.members.map((member) => member?.name || "Member").join(", ")}`}
                        </p>
                      )}
                    </div>
                    {readOnly ? (
                      <span className="badge badge-neutral justify-self-start">{isUnmarked(participant) ? "Not decided yet" : label(participant.status)}</span>
                    ) : (
                      <div className={`grid gap-1.5 ${isFinalRound ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2 sm:grid-cols-4"}`} role="group" aria-label={`Result for ${team ? team.teamName : participant.student?.name || "student"}`}>
                        {statusButtons.map((button) => {
                          const on = participant.status === button.value && !isUnmarked(participant);
                          return (
                            <button
                              key={button.value}
                              type="button"
                              aria-pressed={on}
                              disabled={competitionLocked || busy}
                              onClick={() => updateParticipantStatus(participant, button.value)}
                              className={`btn h-auto min-h-11 whitespace-normal px-1.5 py-1.5 text-sm leading-tight ${on ? (button.value === "DISQUALIFIED" ? "btn-danger" : "btn-primary") : "btn-secondary"}`}
                            >
                              {button.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {!readOnly && !competitionLocked && (
            isLatestRound ? (
              <div className="action-bar mt-4 lg:justify-end">
                {isFinalRound ? (
                  <button type="button" disabled={busyKey === `close-${selectedRound._id}`} onClick={finalizeResults} className="btn btn-primary max-lg:flex-1">
                    <FaCheckCircle aria-hidden />
                    {busyKey === `close-${selectedRound._id}` ? "Preparing..." : "Finish and check results"}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={busyKey === `advance-final-${selectedRound._id}` || selectedCount === 0}
                      onClick={() => moveSelected("final")}
                      className="btn btn-secondary max-lg:flex-1"
                    >
                      To the final ({selectedCount})
                    </button>
                    <button
                      type="button"
                      disabled={busyKey === `advance-next-${selectedRound._id}` || selectedCount === 0}
                      onClick={() => moveSelected("next")}
                      className="btn btn-primary max-lg:flex-1"
                    >
                      To next round ({selectedCount})
                    </button>
                  </>
                )}
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted">
                Only the latest round can send {isTeamEvent ? "teams" : "students"} forward or finish the event.
              </p>
            )
          )}
        </section>
      )}

      {roundModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4">
          <form
            onSubmit={saveRound}
            className="w-full max-w-2xl rounded-card bg-surface p-4 sm:p-5 shadow-pop"
          >
            <div className="mb-5 flex items-center justify-between">
              <h3 className="font-semibold text-ink">
                {editingRoundId ? "Edit Round" : "Create Round"}
              </h3>
              <button
                type="button"
                onClick={() => setRoundModalOpen(false)}
                className="text-sm text-muted hover:text-ink"
              >
                Close
              </button>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="md:col-span-2">
                <div className="mb-1 text-sm font-medium text-ink">Round Name</div>
                <input
                  required
                  value={roundForm.title}
                  onChange={(e) =>
                    setRoundForm((current) => ({ ...current, title: e.target.value }))
                  }
                  className="input w-full"
                />
              </label>
              <div>
                <div className="mb-1 text-sm font-medium text-ink">Date (optional)</div>
                <DatePickerField id="round-date" aria-label="Date of the round" calendar={calendar} value={roundForm.date} onChange={(date) => setRoundForm((current) => ({ ...current, date: date || "" }))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[["startTime", "Starts (optional)"], ["endTime", "Ends (optional)"]].map(([key, name]) => (
                  <label key={key}>
                    <div className="mb-1 text-sm font-medium text-ink">{name}</div>
                    <input type="time" value={roundForm[key]} onChange={(e) => setRoundForm((current) => ({ ...current, [key]: e.target.value }))} className="input w-full" />
                  </label>
                ))}
              </div>
              <label className="md:col-span-2">
                <div className="mb-1 text-sm font-medium text-ink">Place (optional)</div>
                <input value={roundForm.location} maxLength={160} onChange={(e) => setRoundForm((current) => ({ ...current, location: e.target.value }))} className="input w-full" />
              </label>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 text-sm font-medium text-ink md:col-span-2">
                <input
                  type="checkbox"
                  checked={Boolean(roundForm.isFinal)}
                  onChange={(e) =>
                    setRoundForm((current) => ({
                      ...current,
                      isFinal: e.target.checked,
                      title:
                        e.target.checked && !current.title
                          ? "Final Round"
                          : current.title,
                    }))
                  }
                />
                Mark this as the final round
              </label>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="submit"
                disabled={busyKey === "round-save"}
                className="btn btn-primary inline-flex items-center gap-2 font-semibold"
              >
                <FaSave />
                {busyKey === "round-save" ? "Saving..." : "Save round"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this round?"
        message={
          deleteTarget
            ? `${deleteTarget.title} will be removed from this event's round plan.`
            : ""
        }
        confirmLabel="Delete round"
        tone="danger"
        busy={Boolean(deleteTarget && busyKey === `delete-${deleteTarget._id}`)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget?._id) deleteRound(deleteTarget._id);
        }}
      />

    </div>
  );
}
