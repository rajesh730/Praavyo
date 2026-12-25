import { getEventWorkflowStatus } from "@pravyo/core/eventWorkflow";
import { isTeamEventLike } from "@/lib/events/eventParticipationFormat";
import { getEventLifecycleState, isCompletedEvent } from "@/lib/events/eventListTaxonomy";

const STAGES = {
  DRAFT: { label: "Draft", tone: "neutral" },
  OPEN_FOR_REGISTRATION: { label: "Open to join", tone: "success" },
  REGISTRATION_CLOSED: { label: "Joining closed", tone: "warning" },
  ROUND_ACTIVE: { label: "Rounds running", tone: "brand" },
  RESULTS_DRAFT: { label: "Results to publish", tone: "warning" },
};

/** "SPORTS_EVENT" is "Sports event". */
export function eventTypeText(value) {
  const text = String(value || "").replaceAll("_", " ").toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Where an event stands in one short label, the same in every list. */
export function eventBadge(event) {
  const state = getEventLifecycleState(event);
  if (state === "CANCELLED") return { label: "Cancelled", tone: "danger" };
  if (state === "ARCHIVED") return { label: "Archived", tone: "neutral" };
  if (isCompletedEvent(event)) return { label: "Finished", tone: "neutral" };
  return STAGES[getEventWorkflowStatus(event)] || STAGES.DRAFT;
}

/** "1 student", "3 teams". */
export function entriesText(event, count) {
  return `${count} ${isTeamEventLike(event) ? "team" : "student"}${count === 1 ? "" : "s"}`;
}
