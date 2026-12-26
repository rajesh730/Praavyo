/**
 * Every action the Super Admin activity feed records, with its label and
 * group. Plain data (no imports) so the browser filter and the server share
 * one list. Add an action here before recording it anywhere.
 */
export const PLATFORM_ACTIVITY_ACTIONS = {
  SCHOOL_REGISTERED: { label: "School registered", group: "Schools" },
  SCHOOL_APPROVED: { label: "School approved", group: "Schools" },
  SCHOOL_REJECTED: { label: "School rejected", group: "Schools" },
  SCHOOL_ACTIVATED: { label: "School activated", group: "Schools" },
  SCHOOL_DEACTIVATED: { label: "School deactivated", group: "Schools" },
  SCHOOL_STATUS_CHANGED: { label: "School status changed", group: "Schools" },
  SCHOOL_DETAILS_UPDATED: { label: "School details edited", group: "Schools" },
  SCHOOL_PASSWORD_RESET: { label: "School password reset", group: "Schools" },
  SCHOOL_DELETED: { label: "School deleted", group: "Schools" },
  SCHOOL_DELETE_BLOCKED: { label: "School delete blocked", group: "Schools" },
  STUDENT_JOINED: { label: "Independent student joined", group: "Students" },
  STUDENT_CONNECTED: { label: "Student connected to a school", group: "Students" },
  STUDENT_CONNECT_CLASH: { label: "Connected student entered an event twice", group: "Students" },
  STUDENT_BLOCKED: { label: "Independent student blocked", group: "Students" },
  STUDENT_UNBLOCKED: { label: "Independent student unblocked", group: "Students" },
  STUDENT_PASSWORD_LINK: { label: "Password link sent to a student", group: "Students" },
  WRITING_APPROVED: { label: "Student writing approved", group: "Students" },
  WRITING_RETURNED: { label: "Student writing returned", group: "Students" },
  WRITING_DELETED: { label: "Student writing deleted", group: "Students" },
  SPOTLIGHT_HIDDEN: { label: "School taken off the home page", group: "Schools" },
  SPOTLIGHT_SHOWN: { label: "School back on the home page", group: "Schools" },
  STAR_HIDDEN: { label: "Student hidden from Star Students", group: "Students" },
  STAR_SHOWN: { label: "Student back in Star Students", group: "Students" },
  PHOTO_APPROVED: { label: "Student photo approved", group: "Students" },
  PHOTO_RETURNED: { label: "Student photo returned", group: "Students" },
  CAS_RESULTS_PUBLISHED: { label: "CAS results published", group: "Results" },
  CAS_RESULTS_UNPUBLISHED: { label: "CAS results unpublished", group: "Results" },
  CAS_RESULT_CORRECTED: { label: "CAS result corrected", group: "Results" },
  INTERNAL_RESULTS_PUBLISHED: { label: "Internal exam results published", group: "Results" },
  INTERNAL_RESULTS_UNPUBLISHED: { label: "Internal exam results unpublished", group: "Results" },
  INTERNAL_RESULT_CORRECTED: { label: "Internal exam result corrected", group: "Results" },
  EVENT_CREATED: { label: "Event created", group: "Events" },
  EVENT_CANCELLED: { label: "Event cancelled", group: "Events" },
  EVENT_DELETED: { label: "Event deleted", group: "Events" },
  ORGANIZER_OFFER_SUBMITTED: { label: "Organisation offer sent for approval", group: "Organisations" },
  ORGANIZER_OFFER_APPROVED: { label: "Organisation offer approved", group: "Organisations" },
  ORGANIZER_OFFER_REJECTED: { label: "Organisation offer rejected", group: "Organisations" },
};

export const PLATFORM_ACTIVITY_GROUPS = ["Schools", "Students", "Results", "Events", "Organisations"];

export function activityLabel(action) {
  return PLATFORM_ACTIVITY_ACTIONS[action]?.label || String(action || "Activity");
}

export const ACCOUNT_TYPE_LABELS = {
  SUPER_ADMIN: "Super Admin",
  SCHOOL_ADMIN: "School admin",
  TEACHER: "Teacher",
  STUDENT: "Student",
  PARENT: "Guardian",
  ORGANIZER: "Talent organiser",
  UNKNOWN: "Unknown account",
};

export function accountTypeLabel(role) {
  return ACCOUNT_TYPE_LABELS[role] || String(role || "Unknown account");
}
