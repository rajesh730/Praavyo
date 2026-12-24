import mongoose from 'mongoose';
import { casOptions, reqRefId } from './casShared.js';

/**
 * "Didn't attempt": the subject teacher or the school says a student did not
 * take one subject of one CAS exam. That subject is then NG with no grade
 * point (owner, 2026-12-23). A blank mark is never NG by itself; it only means
 * the mark is not entered yet.
 *
 * One row per student, exam and subject. Taking it back, or entering a mark,
 * keeps the row with `active: false`; `history` holds who changed it and when.
 */
const casNotAttemptedSchema = new mongoose.Schema({
  school: reqRefId('User'),
  academicYear: reqRefId('AcademicYear'),
  exam: reqRefId('CasExam'),
  grade: { type: String, required: true, trim: true },
  subject: reqRefId('CasSubject'),
  student: reqRefId('Student'),
  active: { type: Boolean, required: true },
  history: {
    type: [{
      _id: false,
      active: { type: Boolean, required: true },
      at: { type: Date, required: true },
      byModel: { type: String, enum: ['User', 'Teacher'], required: true },
      by: { type: mongoose.Schema.Types.ObjectId, required: true },
      byName: { type: String, default: '', trim: true },
    }],
    default: [],
  },
}, casOptions);

casNotAttemptedSchema.index(
  { school: 1, academicYear: 1, exam: 1, grade: 1, subject: 1, student: 1 },
  { unique: true },
);

export default mongoose.models.CasNotAttempted || mongoose.model('CasNotAttempted', casNotAttemptedSchema);
