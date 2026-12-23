/** What a portfolio entry can be. No imports: screens and routes share it. */
export const PORTFOLIO_KIND_LABELS = {
  COURSE: "Course",
  AWARD: "Award",
  COMPETITION: "Competition",
  PROJECT: "Project",
  SKILL: "Skill",
  VOLUNTEERING: "Volunteering",
  LEADERSHIP: "Leadership",
  INTERNSHIP: "Internship",
  JOB: "Job",
  EXPERIENCE: "Work experience",
  OTHER: "Other",
};

/** The type to show: for "Other", what the owner wrote ("Scout camp"). */
export function portfolioKindLabel(entry) {
  const label = PORTFOLIO_KIND_LABELS[entry?.kind];
  return label && entry.kind !== "OTHER" ? label : entry?.customKind || "Other";
}
