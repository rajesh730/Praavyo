import { gradeRangeText } from "@/lib/academics/gradeRange";
import { plural } from "@/lib/shared/plural";

/** Where a training stands, for whoever runs it. */
export const TRAINING_STATUS = {
  DRAFT: { label: "Draft", tone: "neutral" },
  PENDING: { label: "Waiting for Praavyo", tone: "warning" },
  REJECTED: { label: "Sent back", tone: "danger" },
  PUBLISHED: { label: "Registration open", tone: "success" },
  CLOSED: { label: "Registration closed", tone: "neutral" },
};

/** Where one school stands with it. */
export const SCHOOL_STAGE = {
  REGISTERED: { label: "Waiting for attendance", tone: "neutral" },
  SUBMITTED: { label: "Attendance received", tone: "warning" },
  COMPLETED: { label: "Certificates issued", tone: "success" },
};

/** Schools can see it and register. */
export const isLiveTraining = ({ status }) => status === "PUBLISHED" || status === "CLOSED";

/** "teacher" or "student". */
export const personWord = ({ audience }) => (audience === "TEACHERS" ? "teacher" : "student");

/** Who it is for, in short: "Teachers", "Students, Grades 6–8". */
export const trainingFor = ({ audience, grades }) =>
  audience === "TEACHERS" ? "Teachers" : ["Students", gradeRangeText(grades || [])].filter(Boolean).join(", ");

/** "3 schools", or nothing when there are none. */
export const some = (count, word) => count > 0 && plural(count, word);

/** Short facts on one line; the empty ones are left out. The space before a dot does not break, so no line starts with one. */
export const facts = (...parts) => parts.filter(Boolean).join("\u00a0· ");
