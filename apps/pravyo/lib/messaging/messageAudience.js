// Who a new message to parents goes to. It is chosen when writing the message,
// so the list of parents itself stays a plain list.

const parents = (count) => `${count} parent${count === 1 ? "" : "s"}`;

/**
 * The choices behind "Write message". `reach`: how many the first one reaches,
 * or null while the list shows only some of them.
 */
export function audienceOptions({ isTeacher, reach }) {
  const nobody = reach === 0;
  return [
    { scope: "ALL", label: `${isTeacher ? "My class" : "Whole school"}${reach ? ` (${parents(reach)})` : ""}`, disabled: nobody },
    !isTeacher && { scope: "GRADE", label: "One grade", disabled: nobody },
    { scope: "CHOOSE", label: "Choose parents", disabled: nobody },
  ].filter(Boolean);
}

/** Exactly who the button reaches: "14 parents of Grade 3"; "" while nobody is chosen. */
export function reachText({ scope, grade = "", reach = 0, picked = 0 }) {
  if (scope !== "GRADE") return picked > 0 ? parents(picked) : "";
  if (!grade || reach === 0) return "";
  return reach === null ? `all parents of ${grade}` : `${parents(reach)} of ${grade}`;
}
