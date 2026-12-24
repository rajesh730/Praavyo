import mongoose from "mongoose";

export const USER_NOTIFICATION_STATUSES = ["UNREAD", "SEEN", "READ"];

// Parent notifications start with MESSAGE and NOTICE. The remaining values
// keep the central model ready for the next Pravyo workflows.
export const USER_NOTIFICATION_TYPES = [
  "MESSAGE",
  "NOTICE",
  "EVENT",
  "ACHIEVEMENT",
  "ATTENDANCE",
  "PAYMENT",
  "HOMEWORK",
  "RESULT",
  "CONSENT",
  "MAGAZINE",
  "TRANSFER",
  "WRITING",
  "TRAINING",
  "INQUIRY",
  "GENERAL",
];

const UserNotificationSchema = new mongoose.Schema(
  {
    targetRole: {
      type: String,
      enum: ["STUDENT", "SCHOOL_ADMIN", "PARENT", "TEACHER", "ORGANIZER"],
      required: true,
      index: true,
    },
    recipientUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    recipientStudent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      default: null,
      index: true,
    },
    // TEACHER notifications: the teacher's bell at `school` (a teacher can
    // work at several schools; each school's alerts stay in its own bell).
    recipientTeacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Teacher",
      default: null,
      index: true,
    },
    // PARENT notifications only. `recipientStudent` is still set on these — it
    // is the child the notification is ABOUT, which is what lets the parent app
    // label every row "Aayush • Green Village" and filter by selected child
    // without ever mixing school context (§36).
    recipientParent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Parent",
      default: null,
      index: true,
    },
    // Two alerts have no school: a student's who joined Praavyo alone, and an
    // organisation's (recipientUser is the organisation).
    school: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: function () {
        return !["STUDENT", "ORGANIZER"].includes(this.targetRole);
      },
      index: true,
    },
    category: {
      type: String,
      enum: USER_NOTIFICATION_TYPES,
      default: "MAGAZINE",
      index: true,
    },
    // Canonical API field. `category` remains during the gradual migration
    // because existing school and student notification consumers still read it.
    type: {
      type: String,
      enum: USER_NOTIFICATION_TYPES,
      default: null,
      index: true,
    },
    // Drives the parent notification's colour + icon + sort weight (§17).
    // URGENT → 🔴, ACTION → 🟡, POSITIVE → 🟢, INFO → 🔵.
    // Existing rows have no value; treat a missing priority as INFO.
    priority: {
      type: String,
      enum: ["URGENT", "ACTION", "POSITIVE", "INFO"],
      default: "INFO",
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    body: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000,
    },
    href: {
      type: String,
      default: "",
      trim: true,
      maxlength: 300,
    },
    actionUrl: {
      type: String,
      default: "",
      trim: true,
      maxlength: 300,
    },
    // Related records can come from several collections, so this remains an
    // opaque identifier rather than a ref to one Mongoose model.
    entityId: {
      type: String,
      default: "",
      trim: true,
      maxlength: 100,
      index: true,
    },
    status: {
      type: String,
      enum: USER_NOTIFICATION_STATUSES,
      default: "UNREAD",
      index: true,
    },
    seenAt: { type: Date, default: null },
    readAt: { type: Date, default: null },
    // One source entity is delivered once to each parent/child pair, including
    // when a request is retried or two publish attempts race.
    dedupeKey: {
      type: String,
      default: undefined,
      trim: true,
      maxlength: 300,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    readBy: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        userType: {
          type: String,
          enum: ["STUDENT", "SCHOOL_ADMIN", "PARENT", "TEACHER"],
        },
        readAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    publishedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

UserNotificationSchema.index({
  targetRole: 1,
  school: 1,
  isDeleted: 1,
  publishedAt: -1,
});
UserNotificationSchema.index({
  targetRole: 1,
  recipientStudent: 1,
  isDeleted: 1,
  publishedAt: -1,
});
// Teacher bell at one school.
UserNotificationSchema.index({
  recipientTeacher: 1,
  school: 1,
  isDeleted: 1,
  publishedAt: -1,
});
// Parent inbox, optionally narrowed to the selected child.
UserNotificationSchema.index({
  recipientParent: 1,
  isDeleted: 1,
  publishedAt: -1,
});
UserNotificationSchema.index({
  recipientParent: 1,
  recipientStudent: 1,
  isDeleted: 1,
  publishedAt: -1,
});
UserNotificationSchema.index({
  recipientParent: 1,
  status: 1,
  isDeleted: 1,
  createdAt: -1,
});
UserNotificationSchema.index(
  { dedupeKey: 1 },
  {
    unique: true,
    partialFilterExpression: { dedupeKey: { $type: "string" } },
  }
);

// A dev server that loaded the model before INQUIRY existed keeps that copy
// across hot reloads and refuses the new type; register it afresh.
const cached = mongoose.models.UserNotification;
if (cached && !cached.schema.path("category").enumValues.includes("INQUIRY")) {
  delete mongoose.models.UserNotification;
}

export default mongoose.models.UserNotification ||
  mongoose.model("UserNotification", UserNotificationSchema);
