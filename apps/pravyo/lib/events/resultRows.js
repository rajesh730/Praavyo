import { participantSchoolName } from "@pravyo/core/independentStudents";

const PLACES = ["WINNER", "RUNNER_UP", "THIRD_PLACE", "FINALIST", "PARTICIPANT", "DISQUALIFIED"];
const SAME_AS = { SELECTED: "FINALIST", NOT_SELECTED: "PARTICIPANT" };
const placeOf = (status) => SAME_AS[status] || status || "PARTICIPANT";
const rank = (place) => (PLACES.includes(place) ? PLACES.indexOf(place) : PLACES.length);

/** A place in words, as the school marks it. */
export const PLACE_NAMES = {
  WINNER: "Winner",
  RUNNER_UP: "1st Runner Up",
  THIRD_PLACE: "2nd Runner Up",
  FINALIST: "Finalist",
  PARTICIPANT: "Took part",
  DISQUALIFIED: "Disqualified",
};

const certificateOf = (record) => ({
  id: record.resultId || record._id || null,
  name: record.certificateRecipientName || record.teamName || record.student?.name || "Student",
  issued: Boolean(record.certificateIssuedAt),
  revoked: Boolean(record.certificateRevokedAt),
  reason: record.certificateRevokedReason || "",
});

/**
 * The results of an event, one row for each student or team, winner first.
 * A team carries the certificates of its members.
 */
export function resultRows({ participants = [], results = [] }) {
  const members = new Map();
  results.forEach((result) => {
    const team = result.parentAchievement?._id || result.parentAchievement;
    if (!team) return;
    members.set(String(team), [...(members.get(String(team)) || []), certificateOf(result)]);
  });
  return participants
    .map((entry) => ({
      key: String(entry.teamKey || entry.studentId),
      name: (entry.teamKey ? entry.teamName : entry.student?.name) || entry.teamName || "Student",
      school: participantSchoolName(entry.school),
      place: placeOf(entry.finalStatus),
      round: entry.highestRoundReached || 0,
      certificate: certificateOf(entry),
      members: members.get(String(entry.resultId)) || [],
    }))
    .sort((a, b) => rank(a.place) - rank(b.place) || b.round - a.round || a.name.localeCompare(b.name));
}
