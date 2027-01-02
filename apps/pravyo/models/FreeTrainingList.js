import mongoose from "mongoose";

const personSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    registeredAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

/**
 * Everyone who registered for one free training, in the order they did: the
 * first ones have a seat, the rest wait. One document, so that MongoDB itself
 * adds people one after another and a seat is never given twice.
 */
const FreeTrainingListSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    people: { type: [personSchema], default: [] },
    // Where the online class meets. Only students with a seat are told.
    classLink: { type: String, default: "", trim: true, maxlength: 500 },
    // Who came on each day of the class: { "2027-01-04": [student ids] }.
    attendance: { type: Map, of: [mongoose.Schema.Types.ObjectId], default: undefined },
    // Marks of the addresses already written to (lib/freeTraining/emailTraining.js), never the addresses.
    emailed: { type: [String], default: [] },
  },
  { timestamps: true }
);

export default mongoose.models.FreeTrainingList || mongoose.model("FreeTrainingList", FreeTrainingListSchema);
