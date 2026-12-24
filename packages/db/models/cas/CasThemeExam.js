import mongoose from 'mongoose';
import { casOptions, reqRefId } from './casShared.js';

const casThemeExamSchema = new mongoose.Schema({
  school: reqRefId('User'),
  academicYear: reqRefId('AcademicYear'),
  grade: { type: String, required: true, trim: true },
  subject: reqRefId('CasSubject'),
  themeKey: { type: String, required: true, trim: true, maxlength: 401 },
  exam: reqRefId('CasExam'),
  // Written by every mark save and every publish, so the two can never pass
  // each other (packages/cas/lib/assessment/casMarksGate.js). Never read.
  marksRevision: { type: Number, default: 0 },
}, casOptions);

casThemeExamSchema.index(
  { school: 1, academicYear: 1, grade: 1, subject: 1, themeKey: 1, exam: 1 },
  { unique: true },
);
casThemeExamSchema.index({ school: 1, academicYear: 1, grade: 1, exam: 1 });

// A dev server that loaded the model before `marksRevision` keeps that copy
// across hot reloads and refuses the new field; register it afresh.
if (mongoose.models.CasThemeExam && !mongoose.models.CasThemeExam.schema.path('marksRevision')) {
  delete mongoose.models.CasThemeExam;
}

export default mongoose.models.CasThemeExam || mongoose.model('CasThemeExam', casThemeExamSchema);
