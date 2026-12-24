import mongoose from 'mongoose';
import { casOptions, reqRefId } from './casShared.js';

/**
 * One correction of one student's published card, CAS or Internal Exam: who
 * changed it, when, why, and what each subject said before and after (owner,
 * 2026-12-23). Written once and never edited.
 *
 * It lives apart from the card because taking a grade's results down deletes
 * the cards, and the history has to outlast them. The replaced marks stay with
 * the marks themselves.
 */
const printed = { grade: { type: String, default: null }, obtained: { type: Number, default: null }, fullMarks: { type: Number, default: null } };

const resultCorrectionSchema = new mongoose.Schema({
  school: reqRefId('User'),
  academicYear: reqRefId('AcademicYear'),
  kind: { type: String, enum: ['CAS', 'INTERNAL'], required: true },
  // A CasExam or an InternalExam, and a CasReport or an InternalExamReport, by `kind`.
  exam: { type: mongoose.Schema.Types.ObjectId, required: true },
  report: { type: mongoose.Schema.Types.ObjectId, required: true },
  grade: { type: String, required: true, trim: true },
  student: reqRefId('Student'),
  reason: { type: String, required: true, trim: true, maxlength: 300 },
  changes: {
    type: [{
      _id: false,
      subject: reqRefId('CasSubject'),
      titleEn: { type: String, default: '' },
      titleNe: { type: String, default: '' },
      from: printed,
      to: printed,
    }],
    required: true,
  },
  gpa: { from: { type: Number, default: null }, to: { type: Number, default: null } },
  by: reqRefId('User'),
  byName: { type: String, default: '', trim: true },
}, casOptions);

resultCorrectionSchema.index({ report: 1, createdAt: -1 });
resultCorrectionSchema.index({ school: 1, student: 1, createdAt: -1 });

export default mongoose.models.ResultCorrection || mongoose.model('ResultCorrection', resultCorrectionSchema);
