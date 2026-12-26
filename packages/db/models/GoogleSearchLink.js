import mongoose from "mongoose";

/** Praavyo's one connection to Google Search Console. Written only by lib/googleSearch/googleLink.js. */
const GoogleSearchLinkSchema = new mongoose.Schema(
  {
    key: { type: String, default: "praavyo", unique: true },
    // Google's long-lived permission, encrypted. It can only read.
    sealedToken: { type: String, required: true },
    // The site as Search Console names it: "sc-domain:praavyo.com".
    site: { type: String, required: true },
    connectedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export default mongoose.models.GoogleSearchLink || mongoose.model("GoogleSearchLink", GoogleSearchLinkSchema);
