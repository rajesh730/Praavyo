import mongoose from "mongoose";

/**
 * A talent added by an organiser (or Praavyo) on top of the built-in list in
 * apps/pravyo/lib/talentDiscovery.js. Talents always sit under one of the
 * fixed categories, so search and notifications keep working by category.
 *
 * `key` is the comparable form of the label (lower case, single spaces); one
 * category never holds two talents with the same key, built-in or added.
 * A hidden talent stays on records that already use it, but cannot be chosen
 * again.
 */
const TalentItemSchema = new mongoose.Schema(
  {
    category: { type: String, required: true, trim: true, uppercase: true, maxlength: 40 },
    label: { type: String, required: true, trim: true, maxlength: 60 },
    key: { type: String, required: true, trim: true, lowercase: true, maxlength: 60 },
    status: { type: String, enum: ["ACTIVE", "HIDDEN"], default: "ACTIVE", index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    createdByRole: { type: String, trim: true, maxlength: 40, default: "" },
    hiddenBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    hiddenAt: { type: Date, default: null },
  },
  { timestamps: true }
);

TalentItemSchema.index({ category: 1, key: 1 }, { unique: true });
TalentItemSchema.index({ status: 1, category: 1, label: 1 });

export default mongoose.models.TalentItem || mongoose.model("TalentItem", TalentItemSchema);
