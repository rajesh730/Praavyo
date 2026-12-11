import mongoose from "mongoose";

/**
 * A cached English <-> Nepali translation of one notice text.
 *
 * Keyed by a SHA-256 of the target language and the exact title + body, so the
 * same notice read by 300 parents is translated once, and an edited notice
 * (different text) gets a fresh translation. The cache holds only the notice
 * text the readers already see: no reader, school or student ids.
 * MongoDB removes entries 180 days after they were made (TTL index).
 */
const NoticeTranslationSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    sourceLang: { type: String, enum: ["en", "ne"], required: true },
    targetLang: { type: String, enum: ["en", "ne"], required: true },
    title: { type: String, default: "" },
    body: { type: String, default: "" },
    model: { type: String, default: "" },
  },
  { timestamps: true }
);

NoticeTranslationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60 });

export default mongoose.models.NoticeTranslation ||
  mongoose.model("NoticeTranslation", NoticeTranslationSchema);
