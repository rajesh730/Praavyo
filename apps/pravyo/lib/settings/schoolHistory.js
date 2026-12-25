// What Settings → History says: one list of what changed in the school, newest
// first, in the words a person would use.

const FIELD_WORDS = {
  schoolName: "school name",
  principalName: "principal's name",
  principalPhone: "principal's phone",
  mapEmbedUrl: "map",
  establishedYear: "year established",
  iemisNumber: "IEMIS number",
  state: "province",
  pincode: "postal code",
  teacherRoles: "teacher roles",
};
const FIELDS_SHOWN = 4;

/** "alternateEmail" → "alternate email", for a field nobody has named yet. */
const fieldWords = (key) => FIELD_WORDS[key] || key.replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " ").toLowerCase();
const isGroup = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);

function changedFields(before, after) {
  const keys = new Set([...Object.keys(before || {}), ...Object.keys(after || {})]);
  return [...keys].flatMap((key) => {
    const [left, right] = [before?.[key], after?.[key]];
    if (!FIELD_WORDS[key] && (isGroup(left) || isGroup(right))) return changedFields(left, right);
    return JSON.stringify(left ?? "") === JSON.stringify(right ?? "") ? [] : [fieldWords(key)];
  });
}

function settingsRow(entry) {
  const fields = [...new Set(changedFields(entry.before, entry.after))];
  const more = fields.length - FIELDS_SHOWN;
  const names = more > 1 ? `${fields.slice(0, FIELDS_SHOWN).join(", ")} and ${more} more` : fields.join(", ");
  return fields.length ? [{ id: entry._id, what: "School details", about: `Changed: ${names}`, at: entry.createdAt }] : [];
}

/** Saved settings and everything else that changed, as one list by date. A save that changed nothing is left out. */
export function historyRows(settings = [], activity = []) {
  return [
    ...settings.flatMap(settingsRow),
    ...activity.map((row) => ({ id: `${row.type}-${row.id}`, what: row.description, about: row.title, at: row.createdAt })),
  ].sort((a, b) => new Date(b.at) - new Date(a.at));
}

const DONE = {
  CREATE: "added", IMPORT: "added", DELETE: "removed", BULK_DELETE: "removed", RESTORE: "restored",
  APPROVE: "approved", REJECT: "declined", EXPORT: "downloaded",
};

/** One recorded action in words: "Transferred out", "Teacher removed". */
export function activityWords({ action, targetType, changes } = {}) {
  if (action === "SUSPEND") return "Suspended";
  if (action === "ACTIVATE") return "Made active again";
  if (targetType === "ParticipationRequest" && action === "APPROVE") return "Joined an event";
  if (changes?.after?.status === "TRANSFERRED_OUT") return "Transferred out";
  if (changes?.before?.status === "TRANSFERRED_OUT") return "Transfer undone";
  return `${targetType || "Record"} ${DONE[action] || "changed"}`;
}
