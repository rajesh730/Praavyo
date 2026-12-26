import mongoose from "mongoose";

const { Mixed } = mongoose.Schema.Types;

/** The last check of one public page, for Super Admin → Google Search. Written only by lib/googleSearch/searchPages.js. */
const SearchPageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, unique: true },
    // What Google said of the page, as lib/googleSearch/searchNumbers.js returns it.
    google: Mixed,
    googleAt: Date,
    // Google had the page before and does not have it now.
    lostAt: Date,
    // What lib/googleSearch/pageAudit.js found on the page.
    audit: Mixed,
    auditAt: Date,
    // { phone, computer }, as lib/googleSearch/pageSpeed.js returns them.
    speed: Mixed,
  },
  { timestamps: { createdAt: false, updatedAt: true }, minimize: false }
);

// A page that left the sitemap is no longer checked, and is forgotten.
SearchPageSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

export default mongoose.models.SearchPage || mongoose.model("SearchPage", SearchPageSchema);
