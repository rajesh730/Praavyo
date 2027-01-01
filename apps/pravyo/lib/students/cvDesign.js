import { formatPlacement } from "@/lib/shared/displayFormat";

/**
 * The five designs of My CV and how a CV is cut into A4 pages. No React and no
 * browser here: the screen measures, these rules decide.
 */
export const CV_DESIGNS = [
  { id: "sidebar", name: "Sidebar", hint: "For most students", colour: "navy" },
  { id: "classic", name: "Classic", hint: "For colleges and scholarships", colour: "black" },
  { id: "header", name: "Header", hint: "For clubs and part-time work", colour: "green" },
  { id: "journey", name: "Journey", hint: "Your path, year by year", colour: "navy" },
  { id: "showcase", name: "Showcase", hint: "For art, sport and contests", colour: "wine" },
];
export const CV_COLOURS = [["navy", "Navy", "#0d3270"], ["green", "Green", "#14513f"], ["wine", "Wine red", "#6d1f3a"], ["black", "Black", "#232a33"]];
export const designOf = (id) => CV_DESIGNS.find((row) => row.id === id) || CV_DESIGNS[0];
/** A design wears its own colour until the student chooses one. */
export const colourOf = (form) => form.colour || designOf(form.design).colour;

export const PAGE = { width: 794, height: 1123, top: 64, bottom: 40 };
/** From roomy to tight. The roomiest that fits one page is used. */
export const SIZES = [
  { size: 1.14, gap: 32, row: 16 },
  { size: 1.07, gap: 27, row: 14 },
  { size: 1, gap: 22, row: 11 },
  { size: 0.96, gap: 17, row: 8 },
  { size: 0.92, gap: 13, row: 6 },
];
export const NORMAL = 2;

/**
 * Where each page ends, as counts of blocks. `blocks` are the measured
 * { top, bottom } in the order they stand, `first` and `later` the heights
 * that a first and a later page have for them.
 */
export function cutPages(blocks, first, later) {
  const cuts = [];
  let start = 0;
  blocks.forEach((block, index) => {
    const room = cuts.length ? later : first;
    if (index > start && block.bottom - blocks[start].top > room) {
      cuts.push(index);
      start = index;
    }
  });
  return [...cuts, blocks.length];
}

const WON = ["WINNER", "RUNNER_UP", "THIRD_PLACE"];
/** The first three prizes in large letters: [place, name, who gave it]. */
export function bestAwards(awards) {
  return awards
    .filter((row) => WON.includes(row.placement) || (!row.placement && row.kind === "AWARD"))
    .slice(0, 3)
    .map((row) => {
      const place = WON.includes(row.placement) ? formatPlacement(row.placement) : "Award";
      return { key: row.key, place, title: row.title.replace(new RegExp(` – ${place}$`), ""), by: row.by };
    });
}

const time = (value) => (value ? new Date(value).getTime() : 0);
// The school now, without a saved date, stands on top.
const order = (row) => (row.at ? time(row.at) : row.current ? Infinity : 0);
/** Everything with a date, newest first, each with what it is. Without a date: last. */
export function journeyOf(parts) {
  const rows = (list, kind) => list.map((row) => ({ ...row, label: typeof kind === "function" ? kind(row) : kind, at: row.at || row.date || row.start || null }));
  return [
    ...rows(parts.awards, (row) => (WON.includes(row.placement) || row.kind === "AWARD" ? "Prize" : "Certificate")),
    ...rows(parts.roles, "Experience"),
    ...rows(parts.projects, "Project"),
    ...rows(parts.activities, "Activity"),
    ...rows(parts.writings, "Writing"),
    ...rows(parts.education, "School"),
    ...rows(parts.recommendations || [], "My teacher"),
  ].sort((a, b) => order(b) - order(a));
}
