import mongoose from "mongoose";
import { STUDENT_BIO_MAX_LENGTH } from "@pravyo/core/studentProfile";
import { NO_SCHOOL_STATUSES, STUDENT_STATUSES } from "../studentStatus.js";

// A school and a roll number are required for every student a school has. Only
// a student no school is connected to (NO_SCHOOL_STATUSES) may have neither.
function belongsToSchool() {
  return !NO_SCHOOL_STATUSES.includes(this?.status);
}

/**
 * Student Schema
 * Represents a student as a persistent person across their whole journey.
 *
 * Identity is student-scoped, not school-scoped: the SAME document is reused when
 * a student transfers schools, so all achievements/writings/results stay linked.
 * Top-level `school` / `grade` / `rollNumber` are the CURRENT enrollment; the
 * `enrollments[]` array is the full school + grade + academic-year history.
 * See docs/ACADEMIC_YEAR_AND_PORTFOLIO.md.
 *
 * Status Management:
 * - ACTIVE: Currently enrolled and attending classes
 * - SUSPENDED: Temporarily inactive (disciplinary action)
 * - INACTIVE: No longer enrolled (transferred out, dropped out)
 * - ALUMNI / GRADUATED: passed out of the school's highest grade
 * - INDEPENDENT: joined Praavyo alone; no school connected yet
 * - MERGED: joined into the record the student's school already had
 * - BLOCKED: an independent student Super Admin has blocked
 *
 * Soft Delete: Uses status instead of hard delete to preserve data
 */

// One entry per school + grade + academic session a student has been part of.
const studentEnrollmentSchema = new mongoose.Schema(
  {
    school: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    schoolNameSnapshot: {
      type: String,
      default: "",
      trim: true,
    },
    grade: {
      type: String,
      default: "",
      trim: true,
    },
    rollNumber: {
      type: String,
      default: "",
      trim: true,
    },
    section: {
      type: String,
      default: "",
      trim: true,
    },
    academicYear: {
      type: String,
      default: "",
      trim: true,
    },
    // Canonical AD start year — cross-calendar sort key.
    academicYearStart: {
      type: Number,
      default: null,
    },
    status: {
      type: String,
      enum: ["CURRENT", "PROMOTED", "RETAINED", "TRANSFERRED", "GRADUATED"],
      default: "CURRENT",
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    endedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);
const StudentSchema = new mongoose.Schema(
  {
    // Basic Student Information
    firstName: {
      type: String,
      required: [true, "Please provide first name"],
    },
    middleName: {
      type: String,
    },
    lastName: {
      type: String,
      required: [true, "Please provide last name"],
    },
    name: {
      type: String,
      required: [true, "Please provide a name"],
    },
    email: {
      type: String,
      required: false,
      trim: true,
      lowercase: true,
      unique: true,
      sparse: true,
    },
    platformStudentId: {
      type: String,
      trim: true,
    },
    // "kiran-4821", to be found by others. Never used to sign in, unlike
    // platformStudentId, so it may stand on a profile (lib/students/profileId.js).
    profileId: { type: String, trim: true, default: undefined },
    
    // Login Credentials (Auto-generated)
    username: {
      type: String,
      required: [true, "Please provide username"],
      trim: true,
      lowercase: true,
      sparse: true, // Allow nulls for existing records
    },
    password: {
      type: String, // Hashed password
      required: [true, "Please provide password"],
    },
    // Bumped whenever a password is changed so every older JWT is rejected.
    authVersion: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Account recovery ("Forgot password"): an email the student confirmed
    // with a code in Settings. It is not a login and not the school's contact,
    // so a student who left the school can still recover their account.
    recoveryEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
    },
    recoveryEmailVerifiedAt: {
      type: Date,
      default: null,
    },
    // A recovery email waiting for its code; only the code's hash is kept.
    recoveryPending: {
      email: { type: String, trim: true, lowercase: true, default: "" },
      // Never sent with ordinary student reads (school lists, exports).
      codeHash: { type: String, default: "", select: false },
      expiresAt: { type: Date, default: null },
      attempts: { type: Number, default: 0 },
    },
    
    // Student Details
    dateOfBirth: {
      type: Date,
      required: false,
    },
    gender: {
      type: String,
      enum: ["MALE", "FEMALE", "OTHER"],
      required: false,
    },
    phone: {
      type: String,
      sparse: true,
    },
    grade: {
      type: String,
      required: [true, "Please provide a grade"],
      set: function(name) {
        if (!name) return name;
        const lower = name.toLowerCase().trim();
        // Bachelor years are not school grades and must retain their labels.
        if (/^bachelor - [1-4](st|nd|rd|th) year$/.test(lower)) return name.trim();

        // Pre-primary levels keep their names (same spellings as
        // packages/core/gradeLevels.js canonicalPrePrimary). Checked first so
        // the word map below cannot misread them.
        if (/^(nursery|nur\.?|pre[\s-]?primary|pre[\s-]?school)$/.test(lower)) return 'Nursery';
        if (/^(l\.?\s?k\.?\s?g\.?|lower\s*k\.?g\.?|lower\s*kindergarten|junior\s*k\.?g\.?)$/.test(lower)) return 'LKG';
        if (/^(u\.?\s?k\.?\s?g\.?|upper\s*k\.?g\.?|upper\s*kindergarten|senior\s*k\.?g\.?)$/.test(lower)) return 'UKG';

        // Word map
        const wordMap = {
            'one': 1, 'first': 1, 'two': 2, 'second': 2, 'three': 3, 'third': 3,
            'four': 4, 'fourth': 4, 'five': 5, 'fifth': 5, 'six': 6, 'sixth': 6,
            'seven': 7, 'seventh': 7, 'eight': 8, 'eighth': 8, 'nine': 9, 'ninth': 9,
            'ten': 10, 'tenth': 10, 'eleven': 11, 'twelve': 12
        };
        
        for (const [word, num] of Object.entries(wordMap)) {
            if (lower.includes(word)) return `Grade ${num}`;
        }

        const match = name.match(/\d+/);
        if (match) return `Grade ${parseInt(match[0], 10)}`;
        
        return name;
      }
    },
    rollNumber: {
      type: String,
      required: [belongsToSchool, "Please provide a roll number"],
      trim: true,
    },
    // The school's own registration number for the student, printed on report
    // cards. Unlike the roll number it does not change from year to year.
    // Required when a school registers a student; students registered before
    // this field existed have none until the school adds it.
    registrationNumber: {
      type: String,
      default: "",
      trim: true,
      maxlength: 40,
    },
    // National IEMIS identifier. It is not the school's registration number.
    iemisNumber: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
      maxlength: 50,
    },
    section: {
      type: String,
      default: "",
      trim: true,
    },
    // Optional subjects the SCHOOL assigned this student (one per optional
    // group of their grade, e.g. Computer rather than Accounts). Compulsory
    // subjects are implied and never listed here.
    subjectChoices: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "CasSubject",
      },
    ],
    address: {
      type: String,
      sparse: true,
    },
    // Optional profile photo. Added for the Parent App, whose home screen leads
    // with the child's face (§3, §32). Empty for every existing student, and
    // every surface that renders it falls back to initials, so nothing depends
    // on it being populated.
    photoUrl: {
      type: String,
      default: "",
      trim: true,
    },
    // A new photo waiting for the school, or returned with a reason. Not set
    // when there is none (lib/students/studentPhotos.js).
    photoRequest: {
      type: new mongoose.Schema(
        {
          asset: { type: mongoose.Schema.Types.ObjectId, ref: "MediaAsset", required: true },
          status: { type: String, enum: ["PENDING", "RETURNED"], default: "PENDING" },
          reason: { type: String, trim: true, maxlength: 300, default: "" },
          requestedAt: { type: Date, default: Date.now },
        },
        { _id: false }
      ),
      default: undefined,
    },
    // Who sees the whole profile. New students start open to everyone signed in
    // (openAtStart, lib/portfolio/studentPublicProfile.js). This default stays
    // PRIVATE: it also fills old records, which must not open by being saved.
    publicProfile: {
      visibility: { type: String, enum: ["PRIVATE", "PRAAVYO", "PUBLIC"], default: "PRIVATE" },
      // When the student chose. Empty: still to be asked, once.
      chosenAt: { type: Date, default: undefined },
      // Praavyo opened it, and the student has not said yet who can see it.
      openByDefault: { type: Boolean, default: undefined },
      // A parent's answer about the whole internet (lib/students/profileVisibility.js).
      internet: {
        type: new mongoose.Schema({
          status: { type: String, enum: ["ASKED", "YES", "NO"], required: true },
          at: { type: Date, default: null },
          by: { type: mongoose.Schema.Types.ObjectId, ref: "Parent", default: null },
        }, { _id: false }),
        default: undefined,
      },
      headline: { type: String, trim: true, maxlength: 160, default: "" },
      bio: { type: String, trim: true, maxlength: STUDENT_BIO_MAX_LENGTH, default: "" },
      // The career page (lib/students/career.js): what they enjoy or want to
      // become, and what they plan after school.
      dreams: { type: [{ type: String, trim: true, maxlength: 60 }], default: undefined },
      lookingFor: { type: String, trim: true, maxlength: 160, default: undefined },
      after10: { type: String, trim: true, maxlength: 120, default: undefined },
      after12: { type: String, trim: true, maxlength: 120, default: undefined },
      // Best work, as "entry:<id>", "writing:<id>" or "award:<id>".
      best: { type: [String], default: undefined },
      updatedAt: { type: Date, default: null },
    },
    // What the student changed on their own CV (lib/students/cv.js). It may hold
    // their phone and email, so no other query gets it by accident.
    cv: {
      type: new mongoose.Schema({
        line: { type: String, maxlength: 160 },
        about: { type: String, maxlength: 600 },
        phone: { type: String, maxlength: 20 },
        email: { type: String, maxlength: 120 },
        address: { type: String, maxlength: 120 },
        languages: { type: [String], default: undefined },
        interests: { type: [String], default: undefined },
        hidden: { type: [String], default: undefined },
        design: { type: String, maxlength: 20 },
        colour: { type: String, maxlength: 20 },
      }, { _id: false }),
      default: undefined,
      select: false,
    },
    // Super Admin took them out of Star Students on the home page. Not set otherwise.
    hiddenFromStars: { type: Boolean, default: undefined },
    bloodGroup: {
      type: String,
      enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", ""],
      default: "",
    },
    
    // Parent/Guardian Information
    guardianRelationship: {
      type: String,
      enum: ["FATHER", "MOTHER", "GUARDIAN", "UNCLE", "AUNT", "SIBLING"],
      required: false,
    },
    parentName: {
      type: String,
      required: false,
    },
    parentContactNumber: {
      type: String,
      required: false,
    },
    parentEmail: {
      type: String,
      required: false,
      trim: true,
      lowercase: true,
    },
    parentAlternativeContact: {
      type: String,
      sparse: true,
    },

    // School Reference
    school: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [belongsToSchool, "Please provide a school"],
    },
    // INDEPENDENT students only: the school they SAY they attend. Never proof
    // of enrollment, so never use it to give a school access.
    claimedSchool: {
      name: { type: String, trim: true, maxlength: 160, default: "" },
      school: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    },
    // INDEPENDENT students only: the academic year (AD start) their grade was
    // last confirmed for. No school promotes them, so they confirm it yearly.
    gradeYearStart: { type: Number, default: null },
    // MERGED records only: the school's record this one was joined into.
    mergedInto: { type: mongoose.Schema.Types.ObjectId, ref: "Student", default: null },
    mergedAt: { type: Date, default: null },
    
    // Student status management. Meanings and the shared "off the roster"
    // list live in packages/db/studentStatus.js.
    status: {
      type: String,
      enum: STUDENT_STATUSES,
      default: "ACTIVE",
    },
    // Set while the student is TRANSFERRED_OUT: the school outside Praavyo they
    // moved to, as the school recorded it. Cleared if the move is undone.
    transferOut: {
      toSchoolName: { type: String, trim: true, default: "" },
      toSchoolIemisNumber: { type: String, trim: true, uppercase: true, default: "" },
      toSchoolAddress: { type: String, trim: true, default: "" },
      transferredAt: { type: Date, default: null },
      certificateNumber: { type: String, trim: true, default: "" },
      reason: { type: String, trim: true, default: "" },
      transfer: { type: mongoose.Schema.Types.ObjectId, ref: "StudentTransfer", default: null },
    },

    // Full school + grade + academic-year history. The CURRENT enrollment mirrors
    // the top-level school/grade/rollNumber.
    enrollments: {
      type: [studentEnrollmentSchema],
      default: [],
    },
    
    // Preferred calendar for displaying dates across the app (per student).
    // Bikram Sambat is the platform default.
    calendarPreference: {
      type: String,
      enum: ["AD", "BS"],
      default: "BS",
    },

    // Track when status was changed and by whom
    statusChangedAt: {
      type: Date,
    },
    statusChangedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    
    // Reason for suspension/inactive status
    statusReason: {
      type: String,
    },
    
    // For soft delete - marked as deleted but not removed
    isDeleted: {
      type: Boolean,
      default: false,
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
    
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Create compound unique index for username per school
StudentSchema.index({ username: 1, school: 1 }, { unique: true, sparse: true });
StudentSchema.index({ platformStudentId: 1 }, { unique: true, sparse: true });
StudentSchema.index({ school: 1, isDeleted: 1, status: 1 });
StudentSchema.index({ school: 1, isDeleted: 1, status: 1, createdAt: -1 });
StudentSchema.index({
  school: 1,
  isDeleted: 1,
  status: 1,
  grade: 1,
  createdAt: -1,
});
StudentSchema.index({ school: 1, isDeleted: 1, username: 1 });
StudentSchema.index({ school: 1, isDeleted: 1, platformStudentId: 1 });
StudentSchema.index({ school: 1, isDeleted: 1, rollNumber: 1 });

// Roll number is unique within a grade + school, but ONLY among students who are
// currently on the active roster. Graduated, transferred-out, or inactive
// students release their roll number so the next promoted batch can reuse it
// (e.g. last year's Grade 10 roll 1 graduates, this year a Grade 9 promotes into
// Grade 10 roll 1). See docs/ACADEMIC_YEAR_AND_PORTFOLIO.md.
StudentSchema.index(
  { school: 1, grade: 1, rollNumber: 1 },
  { unique: true, partialFilterExpression: { status: "ACTIVE" } }
);

// Find every student who has ever been enrolled at a school (e.g. an origin
// school's "transferred out / past students" view).
StudentSchema.index({ "enrollments.school": 1, "enrollments.academicYearStart": -1 });

// A dev server keeps models across hot reloads; drop one built from an older
// schema (before INDEPENDENT) so the current definition is registered.
if (mongoose.models.Student && !mongoose.models.Student.schema.path("claimedSchool.name")) {
  delete mongoose.models.Student;
}

export default mongoose.models.Student ||
  mongoose.model("Student", StudentSchema);
