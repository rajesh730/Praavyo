const mongoose = require("mongoose");

const noticeSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxLength: 200,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxLength: 2000,
    },
    type: {
      type: String,
      enum: ["GENERAL", "URGENT", "EVENT", "HOLIDAY", "SHOWCASE"],
      default: "GENERAL",
    },
    scope: {
      type: String,
      enum: ["SCHOOL", "PLATFORM"],
      default: "SCHOOL",
    },
    priority: {
      type: String,
      enum: ["LOW", "NORMAL", "HIGH", "URGENT"],
      default: "NORMAL",
    },
    status: {
      type: String,
      enum: ["DRAFT", "PUBLISHED"],
      default: "PUBLISHED",
    },
    school: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    author: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Event",
      default: null,
    },
    visibility: {
      type: String,
      enum: ["PRIVATE", "PUBLIC"],
      default: "PRIVATE",
    },
    targetAudience: {
      // PLATFORM notices only: false keeps it off the school dashboards. There,
      // `students` means the students who have no school (lib/notices/platformAudience.js).
      schools: {
        type: Boolean,
        default: true,
      },
      students: {
        type: Boolean,
        default: false,
      },
      teachers: {
        type: Boolean,
        default: false,
      },
      parents: {
        type: Boolean,
        default: false,
      },
    },
    grades: [
      {
        type: String,
        trim: true,
      },
    ], // Specific grades (empty means all grades)
    // --- Parent action flags (§11) ---------------------------------------
    // Both default false, so every notice that already exists keeps behaving
    // exactly as it does today: informational, no action button.
    // When set, the parent notice detail shows an "I Understand" button and the
    // notice counts as ACTION REQUIRED until acknowledged.
    requiresAcknowledgement: {
      type: Boolean,
      default: false,
    },
    // When set, the parent is asked YES/NO ("Allow Aayush to participate?") and
    // the decision is recorded per guardian in NoticeReceipt.
    requiresConsent: {
      type: Boolean,
      default: false,
    },
    // Optional deadline shown on the card and used to escalate urgency.
    actionDeadline: {
      type: Date,
      default: null,
    },
    // When guardians were notified about this notice.
    //
    // Exists to make automatic delivery fire EXACTLY ONCE. Publishing a notice
    // to parents dispatches it immediately, but the school can also press
    // "Deliver" on the delivery page, and `notifyGuardians` writes a fresh
    // UserNotification every time it runs — without this marker a notice would
    // arrive twice in the parent's bell and nobody would know why.
    //
    // Null on every notice that already exists, so none of them are treated as
    // already-delivered when the automatic path first runs.
    parentsNotifiedAt: {
      type: Date,
      default: null,
    },
    // Restrict a notice to named students (§16 — "selected students"). Empty
    // means "everyone matching school + grades", which is the existing
    // behaviour.
    targetStudents: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Student",
      },
    ],
    expiryDate: {
      type: Date,
      default: null,
    },
    attachments: [
      {
        name: String,
        url: String,
        type: String,
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
    isDeleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    deletedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    readBy: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        userType: {
          type: String,
          enum: ["STUDENT", "TEACHER", "PARENT", "SCHOOL_ADMIN"],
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
    },
  },
  {
    timestamps: true,
  }
);

noticeSchema.pre("validate", function () {
  if (this.type === "CLUB") {
    this.type = "GENERAL";
  }

  if (this.scope === "PLATFORM") {
    this.school = null;
  }

  if (this.visibility === "PUBLIC") {
    this.isActive = true;
  }

  if (this.status === "DRAFT") {
    this.publishedAt = null;
  } else if (!this.publishedAt) {
    this.publishedAt = new Date();
  }
});

// Index for better performance
noticeSchema.index({ school: 1, publishedAt: -1 });
noticeSchema.index({ school: 1, type: 1, isActive: 1 });
noticeSchema.index({ scope: 1, visibility: 1, publishedAt: -1 });
noticeSchema.index({ event: 1, publishedAt: -1 });
noticeSchema.index({ school: 1, "targetAudience.students": 1, isActive: 1 });
noticeSchema.index({ school: 1, "targetAudience.teachers": 1, isActive: 1 });
noticeSchema.index({ school: 1, "targetAudience.parents": 1, isActive: 1 });
noticeSchema.index({ expiryDate: 1, isActive: 1 });
noticeSchema.index({ scope: 1, isActive: 1, isDeleted: 1, publishedAt: -1 });
noticeSchema.index({
  school: 1,
  scope: 1,
  isActive: 1,
  isDeleted: 1,
  publishedAt: -1,
});
noticeSchema.index({
  school: 1,
  status: 1,
  isActive: 1,
  isDeleted: 1,
  publishedAt: -1,
});
noticeSchema.index({
  school: 1,
  "targetAudience.students": 1,
  isActive: 1,
  isDeleted: 1,
  publishedAt: -1,
});
noticeSchema.index({
  event: 1,
  isActive: 1,
  isDeleted: 1,
  publishedAt: -1,
});

// Virtual for read count
noticeSchema.virtual("readCount", {
  ref: "Notice",
  localField: "_id",
  foreignField: "readBy",
  count: true,
});

// Check if notice is expired
noticeSchema.virtual("isExpired").get(function () {
  return this.expiryDate && new Date() > this.expiryDate;
});

// Ensure virtual fields are serialized
noticeSchema.set("toJSON", { virtuals: true });

const Notice = mongoose.models.Notice || mongoose.model("Notice", noticeSchema);

module.exports = Notice;
