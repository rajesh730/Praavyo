import mongoose from "mongoose";

/**
 * The Super Admin's platform-wide activity feed: who did what, where, when.
 *
 * Written through packages/db/platformTracking.js (recordActivity) from the
 * routes that change something important; action codes and their labels live
 * in packages/core/platformActivityActions.js. Never written from a GET.
 */
const PlatformActivitySchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true },
    // Plain sentence shown in the feed, fixed at the time it happened so a
    // later rename or delete never rewrites history.
    summary: { type: String, required: true, trim: true },
    actor: {
      id: { type: mongoose.Schema.Types.ObjectId, default: null },
      role: { type: String, default: "", trim: true },
      name: { type: String, default: "", trim: true },
    },
    school: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    schoolName: { type: String, default: "", trim: true },
    target: {
      type: { type: String, default: "", trim: true },
      id: { type: mongoose.Schema.Types.ObjectId, default: null },
      name: { type: String, default: "", trim: true },
    },
    details: { type: mongoose.Schema.Types.Mixed, default: null },
    ip: { type: String, default: "", trim: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

PlatformActivitySchema.index({ createdAt: -1 });
PlatformActivitySchema.index({ school: 1, createdAt: -1 });
PlatformActivitySchema.index({ action: 1, createdAt: -1 });
PlatformActivitySchema.index({ "actor.id": 1, createdAt: -1 });

export default mongoose.models.PlatformActivity ||
  mongoose.model("PlatformActivity", PlatformActivitySchema);
