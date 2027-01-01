import { canonicalDistrict, canonicalProvince } from "@/lib/location/nepalLocations";
import { placeOf, shortPlace } from "@/lib/location/schoolPlace";

/** An account that can sign in. */
export const canSignIn = (status) => ["APPROVED", "SUBSCRIBED"].includes(status);

/** Where an account stands, in a word. */
export function accountState(status) {
  if (canSignIn(status)) return { label: "Active", tone: "success" };
  return status === "REJECTED" ? { label: "Rejected", tone: "danger" } : { label: "Not active", tone: "neutral" };
}

/** The saved values an edit form starts with. */
function formOf(fields, row) {
  return {
    ...Object.fromEntries(fields.map(({ key }) => [key, row[key] || ""])),
    province: canonicalProvince(row.province) || row.province || "",
    district: canonicalDistrict(row.district) || row.district || "",
    municipality: row.municipality || "",
  };
}

const SCHOOL_FIELDS = [
  { key: "schoolName", label: "School name", required: true },
  { key: "principalName", label: "Principal" },
  { key: "schoolPhone", label: "Phone", type: "tel", required: true },
  { key: "website", label: "Website", type: "url" },
  { key: "schoolLocation", label: "Address", wide: true },
];
const ORGANIZER_FIELDS = [
  { key: "organizationName", label: "Organisation name", required: true },
  { key: "organizationType", label: "Kind of organisation" },
  { key: "name", label: "Contact person", required: true },
  { key: "phone", label: "Phone", type: "tel", required: true },
  { key: "website", label: "Website", type: "url", wide: true },
];

/**
 * The two kinds of account Super Admin looks after. They share one list, one
 * edit form and one set of questions; this is what differs: how a saved row
 * reads, what can be edited, and where a change is sent.
 */
export const SCHOOLS = {
  search: "Search schools",
  none: "No schools yet",
  who: "The school account",
  tellsByEmail: true,
  kept: "A school with students, teachers, events or marks is kept, and you see what it has.",
  fields: SCHOOL_FIELDS,
  form: (row) => formOf(SCHOOL_FIELDS, row),
  read: (row) => ({
    id: String(row._id),
    name: row.schoolName || row.email,
    sub: "",
    iemisNumber: row.iemisNumber || "",
    person: row.principalName || "",
    phone: row.schoolPhone || "",
    email: row.email || "",
    status: row.status || "SUBSCRIBED",
    ...placeOf(row),
    place: shortPlace(row),
  }),
  requests: {
    edit: (id) => ["PATCH", `/api/schools/${id}/status`],
    status: (id) => ["PUT", `/api/schools/${id}/status`],
    reset: (id) => ["POST", `/api/schools/${id}/reset-password`],
    remove: (id) => ["DELETE", `/api/schools/${id}/status`],
  },
  saved: (reply) => reply.school,
};

export const ORGANIZERS = {
  search: "Search organisers",
  none: "No organisers yet",
  who: "The organiser",
  canHide: true,
  tellsByEmail: false,
  kept: "An organiser with events, trainings or talent requests is kept, and you see what it has.",
  fields: ORGANIZER_FIELDS,
  form: (row) => formOf(ORGANIZER_FIELDS, row),
  read: (row) => ({
    id: row.id,
    name: row.organizationName || row.name || row.email,
    sub: row.organizationType || "",
    hidden: Boolean(row.hidden),
    unseen: canSignIn(row.status) && row.hidden ? "Hidden from public pages" : "",
    person: row.name || "",
    phone: row.phone || "",
    email: row.email || "",
    status: row.status,
    ...placeOf(row),
    place: shortPlace(row),
  }),
  requests: {
    edit: (id) => ["PATCH", `/api/admin/talent-organizers/${id}`],
    status: (id) => ["PATCH", `/api/admin/talent-organizers/${id}`],
    reset: (id) => ["POST", `/api/admin/talent-organizers/${id}/password`],
    remove: (id) => ["DELETE", `/api/admin/talent-organizers/${id}`],
  },
  saved: (reply) => reply.data.organiser,
};

/** Only what was changed is sent: a field the form never got could otherwise be wiped. */
export function changedFields(saved, form) {
  return Object.fromEntries(Object.entries(form).filter(([key, value]) => value !== saved[key]));
}

/** What Super Admin can do to an account: the status it gets, and how the result is said. */
export const ACCOUNT_ACTIONS = {
  APPROVE: { status: "APPROVED", done: "is approved" },
  REJECT: { status: "REJECTED", done: "is rejected" },
  ACTIVATE: { status: "APPROVED", done: "is active again" },
  DEACTIVATE: { status: "UNSUBSCRIBED", done: "is not active now" },
  HIDE: { change: { hidden: true }, done: "is hidden from public pages" },
  SHOW: { change: { hidden: false }, done: "can be on public pages again" },
  RESET: { done: "has a new password" },
  DELETE: { done: "is deleted" },
};

/** The question asked before it is done: what happens to them, in plain words. */
export function askAbout(action, kind, { name }) {
  const mailed = kind.tellsByEmail ? ", and we tell them by email" : "";
  return {
    APPROVE: { title: `Approve ${name}?`, message: `They can sign in at once${mailed}.`, confirmLabel: "Approve", tone: "info" },
    REJECT: { title: `Reject ${name}?`, message: "They cannot sign in. We do not tell them, so call them if they should know why.", confirmLabel: "Reject", tone: "danger" },
    ACTIVATE: { title: `Activate ${name}?`, message: `They can sign in again${mailed}.`, confirmLabel: "Activate", tone: "info" },
    DEACTIVATE: { title: `Deactivate ${name}?`, message: `${kind.who} cannot sign in until you activate it again. Nothing is deleted.`, confirmLabel: "Deactivate", tone: "danger" },
    HIDE: { title: `Hide ${name}?`, message: "Visitors no longer see its logo and its page. It can still sign in and work with schools.", confirmLabel: "Hide", tone: "warning" },
    SHOW: { title: `Show ${name}?`, message: "Visitors see its logo and its page.", confirmLabel: "Show", tone: "info" },
    RESET: { title: `Reset the password of ${name}?`, message: "The password they use now stops working at once. You get the new one to give them.", confirmLabel: "Reset password", tone: "warning" },
    DELETE: { title: `Delete ${name}?`, message: `This cannot be undone. ${kind.kept}`, confirmLabel: "Delete", tone: "danger" },
  }[action];
}
