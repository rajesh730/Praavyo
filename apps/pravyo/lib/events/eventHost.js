/**
 * Who organises an event, as a student is told: their school, Praavyo, or an
 * organisation that Praavyo approved. No database here.
 */
export const HOSTS = [
  ["SCHOOL", "From my school"],
  ["PRAAVYO", "From Praavyo"],
  ["ORGANISATION", "From organisations"],
];

const PRAAVYO_LOGO = "/pravyo-icon.png";
const byOrganisation = (event) => event?.ownerType === "ORGANIZER" || event?.eventOwnershipType === "ORGANIZER_EVENT";

/** `brand`: { id, name, logoUrl } of the organisation. `school`: { name, logoUrl } of the event's school. */
export function eventHost(event, { brand, school } = {}) {
  if (event?.eventScope === "SCHOOL") return { kind: "SCHOOL", id: "", name: school?.name || "School", logoUrl: school?.logoUrl || "" };
  if (byOrganisation(event)) return { kind: "ORGANISATION", id: brand?.id || "", name: brand?.name || "Organisation", logoUrl: brand?.logoUrl || "" };
  return { kind: "PRAAVYO", id: "", name: "Praavyo", logoUrl: PRAAVYO_LOGO };
}

/** The list under one heading for each kind of organiser, or one list when there is only one kind. */
export function groupByHost(events = []) {
  const groups = HOSTS.map(([kind, title]) => ({ kind, title, events: events.filter((event) => (event.host?.kind || "SCHOOL") === kind) })).filter(({ events: rows }) => rows.length);
  return groups.length > 1 ? groups : groups.map((group) => ({ ...group, title: "" }));
}

// What the choices of "My direction" look like in the title or text of an event.
const SIGNS = {
  Drawing: "draw|drawing|art|paint|poster|colour|color|चित्र",
  Stories: "story|stories|book|reading|कथा",
  Singing: "sing|singing|song|music|गीत",
  Dancing: "dance|dancing|नृत्य",
  "Playing outside": "sport|sports|football|cricket|volleyball|badminton|race|running|खेल",
  Numbers: "math|maths|mathematics|number|गणित",
  Science: "science|experiment|विज्ञान",
  Computers: "computer|coding|code|software|app|website|robot|robotics|ui/ux",
  "Art and design": "art|design|draw|drawing|paint|poster|ui/ux|चित्र",
  Writing: "writing|essay|poem|poetry|story|article|निबन्ध|कविता",
  "Nature and farming": "nature|environment|farm|farming|tree|plant|plants",
  "Music and dance": "music|song|singing|dance|dancing|गीत|नृत्य",
  Sports: "sport|sports|football|cricket|volleyball|badminton|race|running|athletics|खेल",
  "History and culture": "history|culture|heritage|traditional|संस्कृति",
  "Building things": "robot|robotics|model|building|engineering",
  Engineer: "engineering|robot|robotics|science|math|maths",
  "Software maker": "computer|coding|code|software|app|website|ui/ux",
  "Artist or designer": "art|design|draw|drawing|paint|poster|ui/ux|चित्र",
  "Writer or journalist": "writing|essay|poem|poetry|story|article|journalism|speech|debate",
  "Farmer or plant scientist": "farm|farming|plant|plants|environment",
  "Business owner": "business|startup",
};
const word = (sign) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${sign})(?![\\p{L}\\p{M}])`, "iu");

/** The dream of the student that this event goes with, or "". Only their own choices from the list are compared. */
export function dreamItFits(event, dreams = []) {
  const text = `${event?.title || ""} ${event?.description || ""}`;
  return dreams.find((dream) => SIGNS[dream] && word(SIGNS[dream]).test(text)) || "";
}
