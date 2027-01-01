import mongoose from "mongoose";

const MAX_WRITING_CONTENT_LENGTH = 50000;

// One comment between the student and the school about this piece.
const commentSchema = new mongoose.Schema({
  role: { type: String, enum: ["STUDENT", "TEACHER", "SCHOOL_ADMIN"], required: true },
  by: { type: mongoose.Schema.Types.ObjectId, default: null },
  name: { type: String, default: "", trim: true, maxlength: 160 },
  text: { type: String, required: true, trim: true, maxlength: 1000 },
  at: { type: Date, default: Date.now },
}, { _id: false });

// An earlier text of this piece, kept to mark what was changed since.
const earlierTextSchema = new mongoose.Schema({
  title: { type: String, default: "" },
  content: { type: String, default: "" },
  at: { type: Date, default: Date.now },
}, { _id: false });

const SchoolMagazineArticleSchema = new mongoose.Schema(
  {
    school: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      // null: written by a student who had no school. Praavyo reviews it
      // (lib/writing/praavyoReview.js).
      default: null,
      index: true,
    },
    authorStudent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      index: true,
    },
    // Authoring-era snapshot: where + when this was written, frozen at creation.
    // `school` (the ref above) remains the owning/origin school and never moves on
    // transfer; these fields just let every surface label the piece as history
    // ("written at X · Grade 9 · 2026") instead of a stale current affiliation.
    // See docs/ACADEMIC_YEAR_AND_PORTFOLIO.md.
    authorSchoolNameSnapshot: {
      type: String,
      default: "",
      trim: true,
    },
    authorGrade: {
      type: String,
      default: "",
      trim: true,
    },
    authorAcademicYear: {
      type: String,
      default: "",
      trim: true,
    },
    authorAcademicYearStart: {
      type: Number,
      default: null,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: MAX_WRITING_CONTENT_LENGTH,
    },
    coverImage: {
      asset: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "MediaAsset",
        default: null,
      },
      url: { type: String, default: "" },
      altText: { type: String, default: "", maxlength: 240 },
    },
    tags: {
      type: [{ type: String, trim: true, maxlength: 40 }],
      default: [],
    },
    // Where the student sent it: FREE_WRITE = the school wall, MAGAZINE =
    // the school magazine. Only MAGAZINE writings can go into an issue, and
    // they stay off the school wall.
    submissionSource: {
      type: String,
      enum: ["FREE_WRITE", "MAGAZINE"],
      default: "FREE_WRITE",
      index: true,
    },
    status: {
      type: String,
      enum: ["DRAFT", "SUBMITTED", "APPROVED", "REJECTED"],
      default: "DRAFT",
      index: true,
    },
    reviewNote: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000,
    },
    // Who the student wants as readers (lib/writing/readers.js). "": sent
    // before the student was asked.
    wantedReaders: { type: String, enum: ["", "SCHOOL", "EVERYONE"], default: "" },
    // Between the student and the school only, so no query gives them unless it
    // asks for them (WITH_REVIEW in lib/writing/readers.js).
    comments: { type: [commentSchema], default: [], select: false },
    // The text as the school sent it back, and the text before the school
    // corrected it.
    sentBack: { type: earlierTextSchema, default: null, select: false },
    beforeSchoolEdit: { type: earlierTextSchema, default: null, select: false },
    submittedAt: {
      type: Date,
      default: null,
    },
    // When Praavyo's team read a public piece by a student without a school.
    checkedAt: { type: Date, default: null },
    // When the school first opened/read this post on the wall. Drives the
    // per-post "unread" marker (null = not yet read by the school).
    schoolReadAt: {
      type: Date,
      default: null,
    },
    firstSubmittedAt: {
      type: Date,
      default: null,
    },
    lastResubmittedAt: {
      type: Date,
      default: null,
    },
    revisionCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    publicationScope: {
      type: String,
      enum: ["SCHOOL_ONLY", "REGISTERED_SCHOOLS"],
      default: "SCHOOL_ONLY",
    },
    isMagazinePublished: {
      type: Boolean,
      default: false,
      index: true,
    },
    // First editorial gate for magazine submissions. A class teacher selects
    // work from their own class; only then does it enter the school's final
    // magazine shortlist. The school still decides what is ultimately printed.
    classTeacherSelectedAt: {
      type: Date,
      default: null,
      index: true,
    },
    classTeacherSelectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    // Set when the school corrects the writing (title, text). The one
    // document is what the wall, magazine, home page and the student's
    // portfolio all read, so an edit shows everywhere at once.
    schoolEditedAt: {
      type: Date,
      default: null,
    },
    // The Khoj research topic this piece is about (models/KhojTopic.js).
    topic: { type: mongoose.Schema.Types.ObjectId, ref: "KhojTopic", default: null, index: true },
    // The magazine the student wrote this for (a DRAFT issue, i.e. one still
    // open for writing). The school then chooses whether to include it.
    requestedIssue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MagazineIssue",
      default: null,
      index: true,
    },
    magazineIssue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MagazineIssue",
      default: null,
      index: true,
    },
    magazineIssueAssignedAt: {
      type: Date,
      default: null,
    },
    magazinePublishedAt: {
      type: Date,
      default: null,
    },
    isPublished: {
      type: Boolean,
      default: false,
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    // The writer turned readers' comments off (models/WritingComment.js).
    commentsOff: { type: Boolean, default: undefined },
    showOnSchoolWall: {
      type: Boolean,
      default: true,
      index: true,
    },
    // First time it went up on the school wall and its readers were notified
    // (lib/schoolWallNotifications.js). Never cleared: showing it again later
    // does not ring everyone a second time.
    schoolWallAnnouncedAt: {
      type: Date,
      default: null,
    },
    isGlobalWallPublished: {
      type: Boolean,
      default: false,
      index: true,
    },
    publishedAt: {
      type: Date,
      default: null,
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
      ref: "Student",
      default: null,
    },
    // "SCHOOL" when the school deleted it (deletedBy then stays null).
    deletedByRole: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

SchoolMagazineArticleSchema.index({
  school: 1,
  status: 1,
  isDeleted: 1,
  updatedAt: -1,
});
SchoolMagazineArticleSchema.index({
  authorStudent: 1,
  updatedAt: -1,
});
SchoolMagazineArticleSchema.index({
  school: 1,
  isDeleted: 1,
  status: 1,
  submittedAt: -1,
  updatedAt: -1,
});
SchoolMagazineArticleSchema.index({
  school: 1,
  isDeleted: 1,
  showOnSchoolWall: 1,
  updatedAt: -1,
});
SchoolMagazineArticleSchema.index({
  isDeleted: 1,
  isGlobalWallPublished: 1,
  updatedAt: -1,
});
SchoolMagazineArticleSchema.index({
  school: 1,
  isDeleted: 1,
  isPublished: 1,
  publishedAt: -1,
});
SchoolMagazineArticleSchema.index({
  status: 1,
  isPublished: 1,
  isDeleted: 1,
  publishedAt: -1,
  updatedAt: -1,
});
SchoolMagazineArticleSchema.index({
  magazineIssue: 1,
  isMagazinePublished: 1,
  isDeleted: 1,
  magazinePublishedAt: 1,
  updatedAt: 1,
});
SchoolMagazineArticleSchema.index({
  school: 1,
  requestedIssue: 1,
  classTeacherSelectedAt: 1,
  isDeleted: 1,
  submittedAt: -1,
});
SchoolMagazineArticleSchema.index({
  challenge: 1,
  isDeleted: 1,
  status: 1,
  createdAt: -1,
});

// A dev server keeps models across hot reloads; drop one built when every
// writing needed a school, or still had a category or extra photos.
const stale = mongoose.models.SchoolMagazineArticle?.schema;
if (stale && (stale.path("school").isRequired || !stale.path("topic") || !stale.path("commentsOff") || stale.path("category") || stale.path("images"))) {
  delete mongoose.models.SchoolMagazineArticle;
}

export default mongoose.models.SchoolMagazineArticle ||
  mongoose.model("SchoolMagazineArticle", SchoolMagazineArticleSchema);
