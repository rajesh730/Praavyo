import mongoose from "mongoose";

const BothSchema = new mongoose.Schema({ en: { type: String, default: "" }, ne: { type: String, default: "" } }, { _id: false });

const PostSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    // "poster": a quote on a drawn picture (`look`). "video": a quote as a film drawn from code (`film`). Neither asks for anything.
    // "lesson": a film with questions in it; `column` is its subject.
    kind: { type: String, enum: ["post", "poster", "video", "lesson"], default: "post" },
    look: { type: String, default: "" },
    film: { type: String, default: "" },
    column: { type: String, required: true },
    title: { type: String, required: true },
    en: { type: String, required: true },
    ne: { type: String, default: "" },
    task: { type: BothSchema, default: () => ({}) },
    answer: { type: BothSchema, default: () => ({}) },
    // When it comes out: its day in Nepal, "2026-12-26", and the hour there. Empty while the desk is off and the post still waits.
    day: { type: String, default: "" },
    hour: { type: Number, default: null },
    // In Learn already, before its turn on the Wall.
    early: { type: Boolean, default: false },
  },
  { _id: false, id: false }
);

/** Praavyo Desk: one document with the switch and every post, in order. Written only by lib/admin/desk.js. */
const DeskSchema = new mongoose.Schema(
  {
    _id: { type: String, default: "desk" },
    on: { type: Boolean, default: false },
    posts: [PostSchema],
    // The numbers of lib/desk/readyPosts.js that were added once, so a deleted one does not come back.
    readyAdded: [Number],
    // Written by lib/desk/deskAlert.js: every post readers were told about, those of the latest alert, and when it went out.
    told: { type: [String], default: undefined },
    alertedIds: { type: [String], default: undefined },
    alertedAt: { type: Date, default: null },
    // Until 2026-12-27: the last day told about. Read only while `told` is missing.
    alertedDay: { type: String, default: "" },
  },
  { timestamps: true, optimisticConcurrency: true }
);

export default mongoose.models.Desk || mongoose.model("Desk", DeskSchema);
