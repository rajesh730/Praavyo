/** Where a student sends a writing: "MAGAZINE" or the school wall ("FREE_WRITE"). */
export function normalizeSubmissionSource(value) {
  return String(value || "").toUpperCase() === "MAGAZINE" ? "MAGAZINE" : "FREE_WRITE";
}
