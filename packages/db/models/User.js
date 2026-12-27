import mongoose from "mongoose";
const { Schema } = mongoose;

const UserSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, "Please provide an email"],
      unique: true,
      trim: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: [true, "Please provide a password"],
    },
    role: {
      type: String,
      // PARENT is accepted here for legacy/compat only — real guardian accounts
      // live in the `Parent` collection (see models/Parent.js), the same way
      // teachers live in `Teacher`. Nothing creates a PARENT User today.
      enum: ["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER", "STUDENT", "PARENT", "ORGANIZER"],
      default: "SCHOOL_ADMIN",
    },
    schoolName: {
      type: String,
      // Only required if role is SCHOOL_ADMIN
    },
    name: {
      type: String, // Generic name for Students/Teachers
    },
    organizationName: {
      type: String,
      trim: true,
      maxlength: 160,
      default: "",
    },
    organizationType: {
      type: String,
      trim: true,
      maxlength: 80,
      default: "",
    },
    // Talent organiser's logo (/api/media/r2/<id>), shown on its events and
    // certificates. Set in Organiser Settings.
    organizationLogoUrl: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "",
    },
    // What the organisation is good at: short names (lib/talent/specialities.js).
    organizationSpecialities: {
      type: [{ type: String, trim: true, maxlength: 40 }],
      default: undefined,
    },
    // Its Google map, checked like a school's (lib/location/googleMapEmbed.js).
    organizationMapUrl: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: undefined,
    },
    // The wide photo on top of its profile, and up to 12 photos of its work (/api/media/r2/<id>).
    organizationCoverUrl: { type: String, trim: true, maxlength: 200, default: undefined },
    organizationPhotos: { type: [{ type: String, trim: true, maxlength: 200 }], default: undefined },
    // Its social pages, checked in lib/talent/socialLinks.js.
    organizationSocial: {
      facebook: { type: String, trim: true, maxlength: 400, default: undefined },
      instagram: { type: String, trim: true, maxlength: 400, default: undefined },
      youtube: { type: String, trim: true, maxlength: 400, default: undefined },
      tiktok: { type: String, trim: true, maxlength: 400, default: undefined },
    },
    // Super Admin took the organisation off the public pages. Not set otherwise.
    organizationHidden: {
      type: Boolean,
      default: undefined,
    },
    // What the organisation does, in its own words. Schools and visitors read it.
    organizationAbout: {
      type: String,
      trim: true,
      maxlength: 800,
      default: "",
    },
    // An organiser on a password Praavyo gave them chooses their own first.
    mustChangePassword: {
      type: Boolean,
      default: undefined,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 40,
      default: "",
    },
    isDefaultAdmin: {
      type: Boolean,
      default: false,
    },
    // Preferred calendar for displaying dates across the app (per user).
    // Bikram Sambat is the platform default.
    calendarPreference: {
      type: String,
      enum: ["AD", "BS"],
      default: "BS",
    },
    // The language Praavyo emails a school in. Not set means English.
    // When the school got its one welcome email.
    welcomeEmailedAt: { type: Date },
    emailLanguage: {
      type: String,
      enum: ["ne", "en"],
    },
    principalName: {
      type: String,
    },
    principalPhone: {
      type: String,
    },
    schoolLocation: {
      type: String,
    },
    // Checked Google Maps embed link (apps/pravyo/lib/googleMapEmbed.js),
    // shown publicly on /schools/[id] like the address.
    schoolMapEmbedUrl: {
      type: String,
      trim: true,
      default: "",
    },
    province: {
      type: String,
      trim: true,
    },
    district: {
      type: String,
      trim: true,
    },
    municipality: {
      type: String,
      trim: true,
    },
    ward: {
      type: String,
      trim: true,
    },
    tole: {
      type: String,
      trim: true,
    },
    streetAddress: {
      type: String,
      trim: true,
    },
    postalCode: {
      type: String,
      trim: true,
    },
    schoolPhone: {
      type: String,
    },
    website: {
      type: String,
    },
    establishedYear: {
      type: Number,
    },
    establishedYearCalendar: {
      type: String,
      enum: ["AD", "BS"],
      default: "AD",
    },
    status: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED", "SUBSCRIBED", "UNSUBSCRIBED"],
      default: "PENDING",
    },
    authVersion: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Default-library CAS subjects (Grades 1–5) this school has received a
    // copy of. Each is copied at most once, so a subject the school deleted
    // is never added back, while subjects added to the library later still
    // arrive. See provisionDefaultCurriculum in packages/cas.
    casDefaultSubjects: {
      type: [Schema.Types.ObjectId],
      default: undefined,
    },
    // Education configuration for schools
    educationLevels: {
      school: { type: Boolean, default: false },
    },
    schoolConfig: {
      type: Schema.Types.Mixed,
      // Don't use defaults for Mixed type - let the API send the full object
    },
  },
  { timestamps: true }
);

UserSchema.index({ role: 1, status: 1, createdAt: -1 });
UserSchema.index({ role: 1, schoolName: 1 });
UserSchema.index({ status: 1, createdAt: -1 });

export default mongoose.models.User || mongoose.model("User", UserSchema);
