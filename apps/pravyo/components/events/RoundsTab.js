"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect starts async round data loading. */

import { participantSchoolName } from "@pravyo/core/independentStudents";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRememberedState } from "@pravyo/ui/rememberedState";
import { Ban, Bell as FaBell, CircleCheck as FaCheckCircle, SquarePen as FaEdit, Play as FaPlay, Plus as FaPlus, Search as FaSearch, Trash2 as FaTrash, Trophy as FaTrophy, UserX } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import ListTabs from "@pravyo/ui/listTabs";
import useShowMore from "@pravyo/ui/showMore";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import Spinner from "@/components/ui/Spinner";
import AppDate from "@/components/common/AppDate";
import DatePickerField from "@pravyo/cas/components/ui/DatePickerField";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { askConfirm } from "@pravyo/ui/dialogs";
import { eventTimeText } from "@/lib/events/eventWhen";
import { getEventStartState } from "@/lib/events/eventStartRules";

// What can be decided about a student in a round. The final gives the places.
const STATUS_NAMES = {
  WINNER: "Winner",
  RUNNER_UP: "1st Runner Up",
  THIRD_PLACE: "2nd Runner Up",
  FINALIST: "Finalist",
  SELECTED: "Selected",
  NOT_SELECTED: "Took part",
  DISQUALIFIED: "Disqualified",
  NOT_ATTEMPTED: "Did not attempt",
};
const ROUND_ANSWERS = ["SELECTED", "NOT_SELECTED"];
const RARE_ANSWERS = ["NOT_ATTEMPTED", "DISQUALIFIED"];
const FINAL_ANSWERS = ["WINNER", "RUNNER_UP", "THIRD_PLACE", "FINALIST", "NOT_SELECTED", ...RARE_ANSWERS];

// Fewer entries than this are found faster by looking than by searching.
const FEW = 10;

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

/** The rounds in a row, each with how many are in it. */
export function RoundTabs({ rounds, selected, onSelect }) {
  return (
    <div role="tablist" aria-label="Rounds" className="tabs">
      {rounds.map((round) => (
        <button key={round._id} type="button" role="tab" aria-selected={String(round._id) === String(selected)} onClick={() => onSelect(String(round._id))} className="tab">
          {isFinalRoundRecord(round) && <FaTrophy aria-hidden size={16} />}
          {round.title || `Round ${round.roundNumber}`}
          <span className="font-medium text-muted">{(round.participants || []).length}</span>
        </button>
      ))}
    </div>
  );
}

/** One student or team in a round, and what was decided about them. */
export function RoundEntry({ entry, isTeam = false, final = false, readOnly = false, disabled = false, showSchool = false, onMark }) {
  const team = isTeam ? summarizeTeamRoundParticipant(entry) : null;
  const name = team ? team.teamName : entry.student?.name || "Student";
  const school = showSchool && (team ? team.schoolName : participantSchoolName(entry.school));
  const unmarked = isUnmarked(entry);
  const status = unmarked ? "" : entry.status || "NOT_ATTEMPTED";
  const parentPhone = entry.student?.parentPhone;
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3 sm:px-4">
      <div className="min-w-0 flex-1 basis-52">
        <p className="break-words font-semibold leading-snug text-ink">{name}</p>
        <p className="break-words text-sm text-muted">
          {[team ? `Captain ${team.captainName}` : entry.student?.grade, school].filter(Boolean).join("\u00a0· ")}
        </p>
        {team && team.members.length > 0 && (
          <p className="break-words text-sm text-muted">{team.memberCount} member{team.memberCount === 1 ? "" : "s"}: {team.members.map((member) => member?.name || "Member").join(", ")}</p>
        )}
        {parentPhone && (
          <p className="break-words text-sm text-muted">Parent <a href={`tel:${parentPhone.replace(/[^\d+]/g, "")}`} className="font-semibold text-brand hover:underline">{parentPhone}</a></p>
        )}
        {!readOnly && !final && RARE_ANSWERS.includes(status) && <p className="text-sm font-medium text-danger">{STATUS_NAMES[status]}</p>}
      </div>
      {readOnly ? (
        <span className={`badge ${ROUND_ANSWERS[0] === status || status === "WINNER" ? "badge-success" : "badge-neutral"}`}>{unmarked ? "Not decided yet" : STATUS_NAMES[status] || "Took part"}</span>
      ) : final ? (
        <select value={status} disabled={disabled} onChange={(event) => onMark(event.target.value)} aria-label={`Place for ${name}`} className="input w-full sm:w-52">
          {unmarked && <option value="" disabled>Choose the place</option>}
          {FINAL_ANSWERS.map((answer) => <option key={answer} value={answer}>{STATUS_NAMES[answer]}</option>)}
        </select>
      ) : (
        <div className="flex w-full gap-2 sm:w-auto" role="group" aria-label={`Result for ${name}`}>
          {ROUND_ANSWERS.map((answer) => (
            <button key={answer} type="button" aria-pressed={status === answer} disabled={disabled} onClick={() => onMark(answer)} className={`btn flex-1 sm:w-28 ${status === answer ? "btn-primary" : "btn-secondary"}`}>
              {STATUS_NAMES[answer]}
            </button>
          ))}
          <OptionsMenu
            label={`More for ${name}`}
            title={name}
            disabled={disabled}
            options={[
              { label: "Did not attempt", icon: UserX, onSelect: () => onMark("NOT_ATTEMPTED") },
              { label: "Disqualified", icon: Ban, onSelect: () => onMark("DISQUALIFIED"), danger: true },
            ]}
          />
        </div>
      )}
    </li>
  );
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

  const selectedRound =
    rounds.find((round) => round._id === selectedRoundId) || rounds[0] || null;
  const isFinalRound = isFinalRoundRecord(selectedRound);
  const latestRound = rounds[rounds.length - 1] || null;
  const isLatestRound =
    selectedRound && latestRound
      ? String(selectedRound._id) === String(latestRound._id)
      : false;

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

  const [shownParticipants, moreParticipants] = useShowMore(visibleParticipants);
  // With one school in the round, its name on every line says nothing.
  const manySchools = new Set((selectedRound?.participants || []).map(({ school }) => String(school?._id || school || ""))).size > 1;
  const filtering = Boolean(searchTerm) || gradeFilter !== "all";
  const searchable = (selectedRound?.participants || []).length > FEW || filtering;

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
          <h2 className="break-words">{rounds.length === 1 ? rounds[0].title : "Rounds"}</h2>
          {!competitionLocked && !readOnly && (startState.mode === "STARTED" || rounds.length > 0) && (
            <button type="button" onClick={openCreateRound} className="btn btn-secondary btn-sm">
              <FaPlus aria-hidden /> Add round
            </button>
          )}
        </div>
        {competitionLocked && !readOnly && (
          <p className="mb-3 text-sm text-muted">Finished. To correct a place, open Results and choose Reopen to correct.</p>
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
          rounds.length > 1 && <RoundTabs rounds={rounds} selected={selectedRound?._id} onSelect={setSelectedRoundId} />
        )}
      </section>

      {selectedRound && (
        <section>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm text-muted">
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
            {!readOnly && !competitionLocked && (
              <OptionsMenu
                label={`More for ${selectedRound.title}`}
                title={selectedRound.title}
                options={[
                  { label: "Send a notice", icon: FaBell, onSelect: () => onAddNotice?.(selectedRound) },
                  { label: "Edit round", icon: FaEdit, onSelect: () => openEditRound(selectedRound) },
                  { label: "Delete round", icon: FaTrash, onSelect: () => setDeleteTarget(selectedRound), danger: true, disabled: busyKey === `delete-${selectedRound._id}` },
                ]}
                className="btn-icon btn-secondary shrink-0"
              />
            )}
          </div>

          {!isFinalRound && (
            <ListTabs
              label="Show"
              className="tabs-fill mt-3"
              tabs={[{ key: "ALL", label: "All", count: roundMetrics.total }, { key: "SELECTED", label: "Selected", count: selectedCount }]}
              active={participantFilter === "selected" ? "SELECTED" : "ALL"}
              onChange={(key) => setParticipantFilter(key.toLowerCase())}
            />
          )}

          {searchable && <div className="mt-3 flex gap-2">
            <div className="relative min-w-0 flex-1">
              <FaSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={`Search ${isTeamEvent ? "team" : "student"}${manySchools ? " or school" : ""}`}
                aria-label="Search"
                className="input w-full pl-11"
              />
            </div>
            {!isTeamEvent && (gradeOptions.length > 1 || gradeFilter !== "all") && (
              <select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="input w-32 shrink-0 sm:w-48" aria-label="Grade">
                <option value="all">All grades</option>
                {gradeOptions.map((grade) => (
                  <option key={grade} value={grade}>{/^\d+$/.test(grade) ? `Grade ${grade}` : grade}</option>
                ))}
              </select>
            )}
          </div>}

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
              {filtering && (
                <button type="button" onClick={() => { setSearchTerm(""); setGradeFilter("all"); }} className="btn btn-ghost btn-sm ml-2">
                  Clear search
                </button>
              )}
            </p>
          ) : (
            <>
            <ul className="m-0 mt-3 list-none divide-y divide-line rounded-card border border-line p-0">
              {shownParticipants.map((participant) => (
                <RoundEntry
                  key={String(participant._id || entryKey(participant))}
                  entry={participant}
                  isTeam={isTeamEvent}
                  final={isFinalRound}
                  readOnly={readOnly || competitionLocked}
                  showSchool={manySchools}
                  disabled={busyKey === `participant-${participant.teamKey || participant._id}`}
                  onMark={(status) => updateParticipantStatus(participant, status)}
                />
              ))}
            </ul>
            {moreParticipants}
            </>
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
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label={editingRoundId ? "Edit round" : "Add a round"}>
          <form onSubmit={saveRound} className="modal-panel space-y-3">
            <h2 className="text-base">{editingRoundId ? "Edit round" : "Add a round"}</h2>
            <label className="block">
              <span className="label">Name</span>
              <input required value={roundForm.title} onChange={(e) => setRoundForm((current) => ({ ...current, title: e.target.value }))} className="input" />
            </label>
            <div>
              <span className="label">Date (optional)</span>
              <DatePickerField id="round-date" aria-label="Date of the round" calendar={calendar} value={roundForm.date} onChange={(date) => setRoundForm((current) => ({ ...current, date: date || "" }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[["startTime", "Starts (optional)"], ["endTime", "Ends (optional)"]].map(([key, name]) => (
                <label key={key} className="min-w-0">
                  <span className="label">{name}</span>
                  <input type="time" value={roundForm[key]} onChange={(e) => setRoundForm((current) => ({ ...current, [key]: e.target.value }))} className="input" />
                </label>
              ))}
            </div>
            <label className="block">
              <span className="label">Place (optional)</span>
              <input value={roundForm.location} maxLength={160} onChange={(e) => setRoundForm((current) => ({ ...current, location: e.target.value }))} className="input" />
            </label>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-ink">
              <input
                type="checkbox"
                checked={Boolean(roundForm.isFinal)}
                onChange={(e) =>
                  setRoundForm((current) => ({
                    ...current,
                    isFinal: e.target.checked,
                    title: e.target.checked && !current.title ? "Final Round" : current.title,
                  }))
                }
              />
              This is the final round
            </label>
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setRoundModalOpen(false)} className="btn btn-secondary">Cancel</button>
              <button type="submit" disabled={busyKey === "round-save"} className="btn btn-primary">{busyKey === "round-save" ? "Saving…" : "Save round"}</button>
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
