import mongoose from 'mongoose';
import { z } from 'zod';
import connectDB from '@pravyo/db';
import CasSubject from '@pravyo/db/models/cas/CasSubject';
import InternalExam from '@pravyo/db/models/cas/InternalExam';
import InternalExamMark from '@pravyo/db/models/cas/InternalExamMark';
import InternalExamReport from '@pravyo/db/models/cas/InternalExamReport';
import InternalExamRecord from '@pravyo/db/models/cas/InternalExamRecord';
import InternalMarkScheme, { SCHOOL_WIDE_GRADE } from '@pravyo/db/models/cas/InternalMarkScheme';
import Teacher from '@pravyo/db/models/Teacher';
import TeacherTeachingAssignment from '@pravyo/db/models/TeacherTeachingAssignment';
import { teacherIdsAtSchool } from '@pravyo/db/teacherMemberships';
import { INTERNAL_EXAMINED_FILTER, studentTakesSubject } from '@pravyo/core/subjectScope';
import { countsInGpa, creditHoursMessage } from '@pravyo/core/casGrading';
import { parseBsNumeric } from '@pravyo/core/nepaliDate';
import { normalizeAttendance, normalizeExtraActivities } from '@pravyo/core/casSupplementary';
import InternalActivitySet from '@pravyo/db/models/cas/InternalActivitySet';
import ResultCorrection from '@pravyo/db/models/cas/ResultCorrection';
import {
  ACTIVITY_ID_PATTERN, MAX_ACTIVITIES, MAX_ACTIVITY_MARKS, activitiesOf, activityLines, activityProblems, activityValue, activityValues, cleanActivities,
} from '@pravyo/core/internalActivities';
import {
  DEFAULT_FULL_MARKS,
  internalExamResult,
  subjectFullMarks,
  subjectLine,
} from '@pravyo/core/internalExamResult';
import {
  DIRECT_INTERNAL_KEY,
  FIELD_ID_PATTERN,
  MAX_FIELDS,
  cleanStructure,
  entryAfter,
  entryColumns,
  entryConflicts,
  entryFromRow,
  legacyStructure,
  splitStructure,
  structureForSubject,
  structureProblems,
  subjectSplit,
  totalFullMarks,
} from '@pravyo/core/internalMarkScheme';
import { assert, requireSchoolAdmin } from '../http/casAccess.js';
import { loadAcademicYear, loadGradeSections, loadSchool, loadStudents } from '../shared/casContext.js';
import { announceResults, cardsAlertedBefore, putAwayAlerts } from '../report/resultAlerts.js';
import { gradeLine } from '../report/publishStatus.js';
import { teachersBySubject } from '../exams/casTeacherAssignmentService.js';

/**
 * Internal (school) exams: the school's own written papers for Grades 1–10.
 *
 *   - The school creates an exam once (First Terminal, …) and it applies to
 *     every grade, like a CAS exam (owner, 2026-11-20). It is stored as one
 *     row per grade, grouped by academic year + name, because each grade
 *     enters marks, publishes and locks on its own. Create, edit and delete
 *     act on the whole group; a grade added later gets the school's exams
 *     the first time its exam list is opened.
 *   - The school enters marks, and so does each subject teacher the Teachers
 *     page lists for a grade: their subject, in every exam of that grade. A
 *     teacher sees only those subjects, on unpublished exams, through the
 *     teacher API; the marks are the same records the school's screens read.
 *   - The school records each student's attendance and extra activities per
 *     exam (InternalExamRecord). CAS does not collect these.
 *   - The school publishes: every student gets a frozen report card that
 *     parents and students read next to their CAS card.
 *
 * Nothing here reads or writes a CAS collection other than the subject
 * register (CasSubject), which is the school's one list of subjects.
 */

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid record identifier');
const grade = z.string().trim().min(1).max(60);
const marksValue = z.number().min(0).max(1000);
const issueDate = z.string().trim().max(10)
  .refine((value) => !value || Boolean(parseBsNumeric(value)), 'Write the issue date in B.S. as YYYY/MM/DD, e.g. 2083/06/08');
const subjectFullMarksInput = z.array(z.object({ subject: objectId, fullMarks: z.number().int().min(1).max(1000) }).strict()).max(40);

// `grade` is the grade the school was looking at: the exam is created for
// every grade, and this grade's copy is returned.
// The school types the exam's name itself; there is no fixed term list and
// nothing is shared with CAS's exam terms (owner, 2026-11-20). `term` from a
// page opened before that change is accepted and ignored.
const ignoredTerm = z.string().max(20).optional();
const examCreateInput = z.object({
  academicYear: objectId,
  grade: grade.optional(),
  term: ignoredTerm,
  name: z.string().trim().min(2).max(120),
  // Heading at the top of the report card; empty = the exam name.
  reportTitle: z.string().trim().max(120).default(''),
  fullMarks: z.number().int().min(1).max(1000).default(DEFAULT_FULL_MARKS),
  subjectFullMarks: subjectFullMarksInput.default([]),
  issueDate: issueDate.default(''),
}).strict();

// Spelled out rather than derived with .partial(): Zod 4 would fill the
// create schema's defaults back in and silently reset unsent fields.
const examUpdateInput = z.object({
  id: objectId,
  term: ignoredTerm,
  name: z.string().trim().min(2).max(120).optional(),
  reportTitle: z.string().trim().max(120).optional(),
  fullMarks: z.number().int().min(1).max(1000).optional(),
  subjectFullMarks: subjectFullMarksInput.optional(),
  issueDate: issueDate.optional(),
}).strict();

// Only the keys sent change; everything else on the row is kept, so two
// people typing different cells of the same student never overwrite each
// other. null clears a value back to "not entered" (never 0).
const optionalMark = z.union([marksValue, z.null()]).optional();
const internalKey = z.string().refine((key) => key === DIRECT_INTERNAL_KEY || FIELD_ID_PATTERN.test(key), 'Unknown internal field');
export const markEntryInput = z.object({
  student: objectId,
  subject: objectId,
  // `marks` is the one-number cell of a subject with no internal part (= theory).
  marks: optionalMark,
  theory: optionalMark,
  internal: z.record(internalKey, z.union([marksValue, z.null()])).optional(),
  absent: z.boolean().optional(),
}).strict();
const marksInput = z.object({
  exam: objectId,
  entries: z.array(markEntryInput).min(1).max(5000),
}).strict();

const structureMarks = z.number().min(0).max(1000);
const structureInput = z.object({
  totalFullMarks: z.number().min(0).max(1000).optional(),
  theoryFullMarks: structureMarks,
  internalFullMarks: structureMarks,
  fields: z.array(z.object({
    id: z.string().regex(FIELD_ID_PATTERN, 'Invalid field id'),
    name: z.string().trim().min(1, 'Every internal field needs a name').max(60),
    fullMarks: z.number().min(0).max(1000),
  }).strict()).max(MAX_FIELDS).default([]),
}).strict();
// The structure is school-wide (every grade, every exam); a subject's own
// TH/INT split lives on the subject (CasSubject.internalMarks). `grade` is accepted
// and ignored so an older open page can still save.
const schemeInput = z.object({
  grade: grade.optional(),
  revision: z.number().int().min(0),
  default: structureInput,
  subjects: z.array(z.unknown()).max(0, 'Per-subject structures are not used: one structure covers every grade').default([]),
}).strict();

const dayCountInput = z.union([z.number().int().min(0).max(400), z.null()]);
const recordsInput = z.object({
  exam: objectId,
  section: z.string().trim().max(60).optional(),
  rows: z.array(z.object({
    student: objectId,
    revision: z.number().int().min(0),
    attendance: z.object({
      workingDays: dayCountInput.optional(),
      presentDays: dayCountInput.optional(),
      absentDays: dayCountInput.optional(),
    }).strict(),
    // Marks by activity id; null clears one. Checked against the school's list.
    activityMarks: z.record(
      z.string().regex(ACTIVITY_ID_PATTERN, 'Unknown activity'),
      z.union([z.number().min(0).max(MAX_ACTIVITY_MARKS), z.null()]),
    ).default({}),
  }).strict()).min(1).max(1000),
}).strict();

const activitiesInput = z.object({
  revision: z.number().int().min(0),
  fields: z.array(z.object({
    id: z.string().regex(ACTIVITY_ID_PATTERN, 'Invalid activity id'),
    name: z.string().trim().min(1, 'Every activity needs a name').max(60),
    fullMarks: z.number().min(0).max(MAX_ACTIVITY_MARKS),
  }).strict()).max(MAX_ACTIVITIES),
}).strict();

const publishingQuery = z.object({
  academicYear: objectId.optional(),
  exam: objectId.optional(),
  grade: grade.optional(),
}).strict().refine((query) => query.exam || (query.academicYear && !query.grade), 'Choose an exam');

let indexes = null;
function ensureIndexes() {
  indexes ||= Promise.all([InternalExam, InternalExamMark, InternalExamReport, InternalExamRecord, InternalMarkScheme, InternalActivitySet, ResultCorrection].map((model) => model.createIndexes()))
    .catch((error) => { indexes = null; throw error; });
  return indexes;
}

export async function ready() {
  await connectDB();
  await ensureIndexes();
}

function serializeExam(row) {
  return {
    id: String(row._id),
    academicYear: String(row.academicYear),
    grade: row.grade,
    name: row.name,
    // As saved; empty means the card prints the exam name.
    reportTitle: row.reportTitle || '',
    fullMarks: row.fullMarks,
    subjectFullMarks: (row.subjectFullMarks || []).map((item) => ({ subject: String(item.subject), fullMarks: item.fullMarks })),
    issueDate: row.issueDate || '',
    published: Boolean(row.publishedAt),
    publishedAt: row.publishedAt || null,
    // Keeps the marks structure it was published with (see InternalExam.markScheme).
    pinned: Boolean(row.markScheme),
  };
}

/** The school's own structure record: one per school, covering every grade. */
async function loadSchoolScheme(actor) {
  return InternalMarkScheme.findOne({ school: actor.school, grade: SCHOOL_WIDE_GRADE }).lean();
}

/**
 * The marks structure an exam of `gradeName` uses: the school-wide one. A
 * grade structure saved before the structure became school-wide still
 * applies until the school saves the school-wide one, so nothing changes
 * under existing marks.
 */
async function loadScheme(actor, gradeName) {
  const schoolWide = await loadSchoolScheme(actor);
  if (schoolWide || !gradeName) return schoolWide;
  return InternalMarkScheme.findOne({ school: actor.school, grade: gradeName })
    .collation({ locale: 'en', strength: 2 })
    .lean();
}

/**
 * How one exam reads its subjects' marks structures:
 *   - pinned (published once): the structure saved on the exam;
 *   - published before structures existed: one theory mark, as it was;
 *   - otherwise: the grade's current structure, with each subject's own split.
 */
function examStructures(exam, scheme, hasMarks) {
  if (exam.markScheme) {
    const pinned = new Map((exam.markScheme.subjects || []).map((row) => [String(row.subject), row.structure]));
    return { structureOf: (subject) => pinned.get(String(subject._id)) || legacyStructure() };
  }
  if (exam.publishedAt) {
    return { structureOf: () => legacyStructure() };
  }
  // Marks typed before the default splits existed keep the school's structure.
  const withDefault = Boolean(exam.subjectDefaults) || !hasMarks;
  return { structureOf: (subject) => currentStructure(scheme, exam, subject, withDefault) };
}

/** The structure a subject uses now: the school's, with the subject's own TH/INT split. */
function currentStructure(scheme, exam, subject, withDefault) {
  const base = structureForSubject(scheme, subject._id, subjectFullMarks(exam, subject._id));
  const split = subjectSplit(subject, { withDefault });
  return split ? splitStructure(base, split) : base;
}

const sameSplit = (a, b) => a.theoryFullMarks === b.theoryFullMarks && a.internalFullMarks === b.internalFullMarks;

/**
 * Which of one grade's unpublished exams hold marks typed before the default
 * splits existed, and so still use the school's structure. Manage Exams offers
 * "Use current structure" on them.
 */
async function examsOnOldSplit(actor, gradeName, exams, subjects) {
  const open = exams.filter((exam) => !exam.publishedAt && !exam.markScheme && !exam.subjectDefaults);
  if (!open.length || !subjects.some((subject) => !subject.internalMarks && subjectSplit(subject))) return new Set();
  const scheme = await loadScheme(actor, gradeName);
  const differs = (exam) => subjects.some((subject) => !sameSplit(
    currentStructure(scheme, exam, subject, false),
    currentStructure(scheme, exam, subject, true),
  ));
  const changed = open.filter(differs).map((exam) => exam._id);
  if (!changed.length) return new Set();
  return new Set((await InternalExamMark.distinct('exam', { school: actor.school, exam: { $in: changed } })).map(String));
}

/**
 * The internal-exam full marks of every subject, for Manage Subjects:
 * `gradeDefault(grade)` is the school's structure for the grade, `marksOf(row)`
 * what one subject uses (its own split, its default, or the school's).
 */
export async function loadSubjectMarks(actor) {
  requireSchoolAdmin(actor);
  await ready();
  const schemes = await InternalMarkScheme.find({ school: actor.school }).lean();
  const schemeFor = (gradeName) => schemes.find((row) => row.grade === SCHOOL_WIDE_GRADE)
    || schemes.find((row) => nameKey(row.grade) === nameKey(gradeName)) || null;
  const pick = ({ theoryFullMarks, internalFullMarks }) => ({ theoryFullMarks, internalFullMarks });
  return {
    gradeDefault: (gradeName) => pick(structureForSubject(schemeFor(gradeName), '')),
    marksOf: (subject) => ({
      ...pick(subjectSplit(subject) || structureForSubject(schemeFor(subject.grade), subject._id)),
      custom: Boolean(subject.internalMarks),
    }),
  };
}

/**
 * Refuse a change to a subject's full marks while marks already entered in
 * the grade's unpublished exams would no longer fit. `subject` is the row as
 * it would be saved.
 */
export async function assertSubjectMarksFit(actor, subject) {
  requireSchoolAdmin(actor);
  await ready();
  const conflicts = await schemeConflicts(actor, subject.grade, await loadScheme(actor, subject.grade), { subject });
  assert(
    !conflicts.length,
    `Marks already entered would not fit these full marks. Correct or clear them first: ${conflicts.slice(0, 6).join('; ')}${conflicts.length > 6 ? '; …' : ''}`,
    409,
  );
}

function serializeStructure(structure) {
  const clean = cleanStructure(structure);
  return { ...clean, totalFullMarks: totalFullMarks(clean) };
}

function serializeScheme(row) {
  if (!row) return null;
  return {
    id: String(row._id),
    grade: row.grade,
    revision: row.revision || 0,
    default: serializeStructure(row.default),
    subjects: (row.subjects || []).map((item) => ({ subject: String(item.subject), structure: serializeStructure(item.structure) })),
    updatedAt: row.updatedAt || null,
  };
}

/**
 * The Teachers page's subject-teacher rows (grade + subject per teacher): the
 * ONLY source of internal-exam mark entry (owner, 2026-11-20: "for Grade 10
 * it's English"). A teacher gets their subject in every internal exam of
 * that grade, and nothing else. Grades match case-insensitively.
 */
function subjectTeacherRows(actor, filter = {}) {
  return TeacherTeachingAssignment.find({ school: actor.school, assignmentType: 'SUBJECT_TEACHER', subject: { $ne: null }, ...filter })
    .collation({ locale: 'en', strength: 2 });
}

/**
 * What the actor may do with one grade's copy of an exam. School admin:
 * everything. Teacher: only the subjects the Teachers page gives them in
 * that grade; they neither see nor edit the others.
 */
async function examAccess(actor, exam) {
  if (actor.role === 'SCHOOL_ADMIN') return { canRead: true, editSubjects: null };
  assert(actor.role === 'TEACHER', 'Only the school and its teachers can open internal exams', 403);
  const rows = await subjectTeacherRows(actor, { teacher: actor.id, grade: exam.grade }).select('subject').lean();
  const editSubjects = new Set(rows.map((row) => String(row.subject)));
  return { canRead: editSubjects.size > 0, editSubjects };
}

async function loadExam(actor, id) {
  assert(/^[a-f\d]{24}$/i.test(String(id || '')), 'Choose an exam');
  const exam = await InternalExam.findOne({ _id: id, school: actor.school }).lean();
  assert(exam, 'Exam not found', 404);
  return exam;
}

/** The grade's active subjects switched on for the internal exam, in register order. */
async function gradeSubjects(actor, gradeName) {
  return CasSubject.find({ school: actor.school, grade: gradeName, status: 'ACTIVE', ...INTERNAL_EXAMINED_FILTER })
    .select('grade code titleEn titleNe sequence creditHours countsInGpa kind sections internalMarks')
    .sort({ sequence: 1, titleEn: 1 })
    .lean();
}

/** Grades the actor can see: all of the school's for the admin, assigned grades for a teacher. */
export async function listExamGrades(actor) {
  await ready();
  if (actor.role === 'SCHOOL_ADMIN') return null;
  const rows = await subjectTeacherRows(actor, { teacher: actor.id }).select('grade').lean();
  return [...new Set(rows.map((row) => row.grade))];
}

// Exam names and grades match case-insensitively, like the unique index.
const NAME_COLLATION = { locale: 'en', strength: 2 };
const nameKey = (value) => String(value || '').trim().toLowerCase();

/** The school's configured grades (its Pravyo settings). */
async function schoolGrades(actor) {
  return (await loadSchool(actor)).grades || [];
}

/** Every grade's copy of one school-wide exam: same school, year and name. */
async function examGroup(actor, exam) {
  return InternalExam.find({ school: actor.school, academicYear: exam.academicYear, name: exam.name })
    .collation(NAME_COLLATION)
    .lean();
}

/** Insert exam rows, skipping any a parallel request already created. */
async function insertExamRows(rows) {
  if (!rows.length) return;
  try {
    await InternalExam.insertMany(rows, { ordered: false });
  } catch (error) {
    const writeErrors = error?.writeErrors || [];
    const duplicatesOnly = error?.code === 11000 || (writeErrors.length && writeErrors.every((item) => (item.code ?? item.err?.code) === 11000));
    if (!duplicatesOnly) throw error;
  }
}

/**
 * Gives `gradeName` its copy of every school-wide exam of the year it is
 * missing (a grade added after the exam was created, or exams made per grade
 * before exams were school-wide). Returns each exam's position (by name) in
 * the order the school created them, so every grade lists them alike.
 */
async function syncGradeExams(actor, year, gradeName) {
  const rows = await InternalExam.find({ school: actor.school, academicYear: year.id })
    .select('grade name reportTitle issueDate createdAt createdBy')
    .sort({ createdAt: 1, _id: 1 })
    .lean();
  const groups = new Map();
  for (const row of rows) {
    const key = nameKey(row.name);
    if (!groups.has(key)) groups.set(key, { first: row, grades: new Set() });
    groups.get(key).grades.add(nameKey(row.grade));
  }
  const grades = await schoolGrades(actor);
  if (grades.some((item) => nameKey(item) === nameKey(gradeName))) {
    await insertExamRows([...groups.values()]
      .filter((group) => !group.grades.has(nameKey(gradeName)))
      .map(({ first }) => ({
        school: actor.school,
        academicYear: year.id,
        grade: gradeName,
        name: first.name,
        reportTitle: first.reportTitle || '',
        issueDate: first.issueDate || '',
        createdBy: first.createdBy || null,
      })));
  }
  return new Map([...groups.keys()].map((key, index) => [key, index]));
}

/** A grade's exams for a year, plus its examined subjects for the full-marks editor. */
export async function listExams(actor, { academicYear, grade: gradeName }) {
  await ready();
  assert(academicYear && gradeName, 'Choose an academic year and grade');
  const year = await loadAcademicYear(actor, academicYear);
  const isTeacher = actor.role === 'TEACHER';
  if (isTeacher) {
    // A teacher of a subject in this grade (Teachers page) sees every exam of
    // the grade still open: published results are locked and leave their list
    // (the school unpublishes to reopen one). Anyone else sees none.
    const teaches = await subjectTeacherRows(actor, { teacher: actor.id, grade: gradeName }).select('_id').limit(1).lean();
    if (!teaches.length) return { exams: [], subjects: [] };
  } else {
    requireSchoolAdmin(actor);
  }
  const order = await syncGradeExams(actor, year, gradeName);
  const [rows, subjects] = await Promise.all([
    InternalExam.find({ school: actor.school, academicYear: year.id, grade: gradeName, ...(isTeacher ? { publishedAt: null } : {}) }).sort({ createdAt: 1 }).lean(),
    isTeacher ? [] : gradeSubjects(actor, gradeName),
  ]);
  const oldSplit = isTeacher ? new Set() : await examsOnOldSplit(actor, gradeName, rows, subjects);
  const position = (row) => order.get(nameKey(row.name)) ?? Number.MAX_SAFE_INTEGER;
  return {
    exams: rows.sort((a, b) => position(a) - position(b))
      .map((row) => ({ ...serializeExam(row), oldSplit: oldSplit.has(String(row._id)) })),
    subjects: subjects.map((row) => ({ id: String(row._id), code: row.code, titleEn: row.titleEn, titleNe: row.titleNe || '' })),
  };
}

async function assertSubjectsInGrade(actor, gradeName, overrides) {
  if (!overrides.length) return;
  const ids = overrides.map((row) => row.subject);
  const count = await CasSubject.countDocuments({ _id: { $in: ids }, school: actor.school, grade: gradeName });
  assert(count === new Set(ids).size, 'A subject in the full-marks list is not in this grade');
}

const gradeList = (rows) => rows.map((row) => row.grade).join(', ');

/**
 * Create a school-wide exam: one copy for every grade of the school (plus
 * the grade on screen). Grades that already have an exam of this name in the
 * year keep theirs. Returns the copy for `grade`.
 */
export async function createExam(actor, input) {
  requireSchoolAdmin(actor);
  await ready();
  const { subjectFullMarks: overrides, grade: gradeName, term: _term, ...data } = examCreateInput.parse(input);
  const year = await loadAcademicYear(actor, data.academicYear);
  const grades = [];
  for (const item of [...await schoolGrades(actor), gradeName].filter(Boolean)) {
    if (!grades.some((known) => nameKey(known) === nameKey(item))) grades.push(item);
  }
  assert(grades.length, 'Add the school’s grades in its settings before creating an exam');
  if (overrides.length) {
    assert(gradeName, 'Choose the grade these subject full marks belong to');
    await assertSubjectsInGrade(actor, gradeName, overrides);
  }

  const existing = await InternalExam.find({ school: actor.school, academicYear: year.id, name: data.name })
    .collation(NAME_COLLATION).select('grade').lean();
  const have = new Set(existing.map((row) => nameKey(row.grade)));
  const missing = grades.filter((item) => !have.has(nameKey(item)));
  assert(missing.length, `${data.name} already exists for every grade in ${year.label}`, 409);

  await insertExamRows(missing.map((item) => ({
    ...data,
    academicYear: year.id,
    grade: item,
    subjectFullMarks: nameKey(item) === nameKey(gradeName) ? overrides : [],
    school: actor.school,
    createdBy: actor.id,
  })));
  const [row] = await InternalExam.find({ school: actor.school, academicYear: year.id, name: data.name, grade: gradeName || missing[0] })
    .collation(NAME_COLLATION).limit(1).lean();
  assert(row, 'The exam could not be created. Reload and try again.', 409);
  return { ...serializeExam(row), createdForGrades: missing };
}

/**
 * Edit a school-wide exam. Name, report title and issue date change on every grade's
 * copy, so they stay one exam; subject full marks belong to this grade's
 * copy only. While a grade's results are published only the issue date can
 * change, and it is carried onto the cards already out, as for CAS.
 */
export async function updateExam(actor, input) {
  requireSchoolAdmin(actor);
  await ready();
  const { id, subjectFullMarks: overrides, term: _term, ...shared } = examUpdateInput.parse(input);
  const exam = await loadExam(actor, id);
  const group = await examGroup(actor, exam);
  const published = group.filter((row) => row.publishedAt);
  const changesCards = Boolean(overrides)
    || Object.entries(shared).some(([key, value]) => key !== 'issueDate' && value !== (exam[key] ?? ''));
  assert(!published.length || !changesCards, `${exam.name} is shared by every grade. Unpublish its results for ${gradeList(published)} before changing it.`, 409);
  if (shared.name && nameKey(shared.name) !== nameKey(exam.name)) {
    const clash = await InternalExam.exists({ school: actor.school, academicYear: exam.academicYear, name: shared.name }).collation(NAME_COLLATION);
    assert(!clash, `An exam named ${shared.name} already exists in this academic year`, 409);
  }
  if (overrides) await assertSubjectsInGrade(actor, exam.grade, overrides);

  const ids = group.map((row) => row._id);
  const { issueDate: date, ...rest } = shared;
  if (Object.keys(rest).length) {
    await InternalExam.updateMany({ school: actor.school, _id: { $in: ids }, publishedAt: null }, { $set: rest }, { runValidators: true });
  }
  if (date !== undefined) {
    await InternalExam.updateMany({ school: actor.school, _id: { $in: ids } }, { $set: { issueDate: date } }, { runValidators: true });
    await InternalExamReport.updateMany({ school: actor.school, exam: { $in: ids } }, { $set: { 'snapshot.issueDate': date } });
  }
  if (overrides) {
    await InternalExam.updateOne({ _id: exam._id, school: actor.school }, { $set: { subjectFullMarks: overrides } }, { runValidators: true });
  }
  return serializeExam(await loadExam(actor, id));
}

/**
 * Delete a school-wide exam from every grade, with every grade's marks,
 * attendance and activities for it. Refused while any grade is published.
 */
export async function deleteExam(actor, { id }) {
  requireSchoolAdmin(actor);
  await ready();
  const exam = await loadExam(actor, id);
  const group = await examGroup(actor, exam);
  const published = group.filter((row) => row.publishedAt);
  assert(!published.length, `${exam.name} is shared by every grade. Unpublish its results for ${gradeList(published)} before deleting it.`, 409);
  const ids = group.map((row) => row._id);
  await InternalExamMark.deleteMany({ school: actor.school, exam: { $in: ids } });
  await InternalExamRecord.deleteMany({ school: actor.school, exam: { $in: ids } });
  await InternalExam.deleteMany({ school: actor.school, _id: { $in: ids }, publishedAt: null });
  return { id: String(exam._id), grades: group.map((row) => row.grade) };
}

/** Who is in the grade and what they are marked on: everything on a sheet but the marks. */
async function sheetBase(actor, exam) {
  const year = await loadAcademicYear(actor, String(exam.academicYear));
  const [subjects, roster, scheme] = await Promise.all([
    gradeSubjects(actor, exam.grade),
    loadStudents(actor, { grade: exam.grade, yearStart: year.yearStart, history: Boolean(exam.publishedAt) }),
    loadScheme(actor, exam.grade),
  ]);
  return { year, subjects, roster, scheme };
}

const examMarks = (actor, exam, session = null) => InternalExamMark.find({ school: actor.school, exam: exam._id })
  .select('student subject marks theory internal absent').session(session).lean();

/**
 * Everything the mark-entry grid and the results screen need: subjects with
 * their marks structure, students with the subjects each takes, the marks,
 * and each student's computed result.
 */
async function buildSheet(actor, exam, options) {
  const [base, markRows] = await Promise.all([sheetBase(actor, exam), examMarks(actor, exam)]);
  return sheetOf(base, exam, markRows, options);
}

function sheetOf({ year, subjects: allSubjects, roster, scheme }, exam, markRows, { section = '', subjectIds = null } = {}) {
  const structures = examStructures(exam, scheme, markRows.length > 0);
  // A teacher's sheet holds only their assigned subjects (marks and results too).
  const subjectRows = subjectIds ? allSubjects.filter((row) => subjectIds.has(String(row._id))) : allSubjects;

  const subjects = subjectRows.map((row) => {
    const structure = cleanStructure(structures.structureOf(row));
    return {
      id: String(row._id),
      code: row.code,
      titleEn: row.titleEn,
      titleNe: row.titleNe || '',
      creditHours: Number.isFinite(row.creditHours) ? row.creditHours : null,
      countsInGpa: countsInGpa(row),
      fullMarks: totalFullMarks(structure),
      structure,
      columns: entryColumns(structure),
      raw: row,
    };
  });

  const marks = {};
  for (const row of markRows) {
    if (subjectIds && !subjectIds.has(String(row.subject))) continue;
    const student = String(row.student);
    marks[student] ||= {};
    marks[student][String(row.subject)] = entryFromRow(row);
  }

  const students = roster
    .filter((student) => !section || student.section === section)
    .map((student) => {
      const takes = subjects.filter((subject) => studentTakesSubject(subject.raw, student));
      return {
        ...student,
        takes: takes.map((subject) => subject.id),
        result: internalExamResult({ subjects: takes, marks: marks[student.id] || {} }),
      };
    });

  return { year, subjects: subjects.map(({ raw, ...subject }) => subject), students, marks };
}

export async function loadSheet(actor, { exam: examId, section = '' }) {
  await ready();
  const exam = await loadExam(actor, examId);
  const access = await examAccess(actor, exam);
  assert(access.canRead, 'Your school has not assigned you a subject in this exam', 403);
  const sections = await loadGradeSections(actor, exam.grade);
  assert(!section || sections.includes(section), 'Choose a section configured for this grade');
  const sheet = await buildSheet(actor, exam, { section, subjectIds: access.editSubjects });

  const subjects = sheet.subjects.map((subject) => {
    const lines = sheet.students
      .filter((student) => student.takes.includes(subject.id))
      .map((student) => student.result.subjects.find((line) => line.id === subject.id));
    return {
      ...subject,
      canEdit: !exam.publishedAt && (access.editSubjects === null || access.editSubjects.has(subject.id)),
      // Students taking this subject who need nothing more entered.
      entered: lines.filter((line) => line?.entered).length,
      partial: lines.filter((line) => line?.partial).length,
      expected: lines.length,
    };
  });

  return {
    exam: serializeExam(exam),
    sections,
    subjects,
    students: sheet.students,
    marks: Object.fromEntries(sheet.students.map((student) => [student.id, sheet.marks[student.id] || {}])),
    canPublish: actor.role === 'SCHOOL_ADMIN',
  };
}

const MAX_REVISIONS = 20;
const sameEntry = (a, b) => (a?.theory ?? null) === (b?.theory ?? null)
  && Boolean(a?.absent) === Boolean(b?.absent)
  && JSON.stringify(Object.entries(a?.internal || {}).sort()) === JSON.stringify(Object.entries(b?.internal || {}).sort());
const hasTwoDecimals = (value) => Math.abs(Math.round(value * 100) - value * 100) < 1e-6;

/**
 * Save typed marks. Each entry changes only the parts it sends (theory, an
 * internal field, absent); the server checks every value against the
 * subject's structure and works out the totals itself.
 *
 * `absent` is "Didn't attempt" the written paper (or the internal part, in a
 * subject without one): that paper then has no marks, and a mark typed for it
 * takes "Didn't attempt" off again. Internal marks stay as they are.
 *
 * Each mark is read and written in one transaction, so two people typing
 * different parts of the same student's marks keep both, and a mark saved
 * while the results are being published is refused (holdExam).
 */
export async function saveMarks(actor, input) {
  await ready();
  const data = marksInput.parse(input);
  const exam = await loadExam(actor, data.exam);
  assert(!exam.publishedAt, PUBLISHED_MARKS_MESSAGE, 409);
  const access = await examAccess(actor, exam);
  assert(access.canRead, 'Your school has not assigned you a subject in this exam', 403);
  const sheet = await buildSheet(actor, exam);

  return mongoose.connection.transaction(async (session) => {
    const operations = await markOperations(actor, { exam, sheet, access, entries: data.entries }, session);
    if (!operations.length) return { saved: 0 };
    const held = await holdExam(actor, exam, session);
    assert(held, PUBLISHED_MARKS_MESSAGE, 409);
    // The exam's first marks: from here on it keeps the default splits they were
    // checked against (see InternalExam.subjectDefaults).
    if (!held.markScheme && !held.subjectDefaults
      && !(await InternalExamMark.exists({ school: actor.school, exam: exam._id }).session(session))) {
      await InternalExam.updateOne({ _id: exam._id, school: actor.school }, { $set: { subjectDefaults: true } }, { session });
    }
    await InternalExamMark.bulkWrite(operations, { ordered: true, session });
    return { saved: operations.length };
  });
}

const PUBLISHED_MARKS_MESSAGE = 'These results are published, so their marks are locked. The school can correct one student in Published Results, or unpublish the grade.';

/**
 * Hold an unpublished exam's marks while a transaction saves or publishes
 * them: both write the exam's row, so the database lets only one through at a
 * time. Null once its results are published.
 */
function holdExam(actor, exam, session) {
  return InternalExam.findOneAndUpdate(
    { _id: exam._id, school: actor.school, publishedAt: null },
    { $inc: { marksRevision: 1 } },
    { session, returnDocument: 'after', timestamps: false },
  ).lean();
}

/**
 * What typed `entries` change: the writes for InternalExamMark, each checked
 * against the subject's structure and keeping the value it replaces.
 */
export async function markOperations(actor, { exam, sheet, access, entries }, session) {
  const students = new Map(sheet.students.map((student) => [student.id, student]));
  const subjects = new Map(sheet.subjects.map((subject) => [subject.id, subject]));
  const existingRows = await InternalExamMark.find({
    school: actor.school,
    exam: exam._id,
    student: { $in: [...new Set(entries.map((entry) => entry.student))] },
    subject: { $in: [...new Set(entries.map((entry) => entry.subject))] },
  }).select('student subject marks theory internal absent enteredBy enteredByRole').session(session).lean();
  const existing = new Map(existingRows.map((row) => [`${row.student}:${row.subject}`, row]));

  const operations = [];
  const merged = new Map();
  for (const entry of entries) {
    const student = students.get(entry.student);
    const subject = subjects.get(entry.subject);
    assert(student, 'A student in this list is not enrolled in this grade');
    assert(subject, 'A subject in this list is not examined in this grade');
    assert(student.takes.includes(subject.id), `${student.name} does not take ${subject.titleEn}`);
    assert(
      access.editSubjects === null || access.editSubjects.has(subject.id),
      `You are not assigned to enter ${subject.titleEn} marks`,
      403,
    );

    const key = `${entry.student}:${entry.subject}`;
    const columns = new Map(subject.columns.map((column) => [column.key, column]));
    const check = (column, value) => {
      if (value === null) return;
      assert(column, `${subject.titleEn} has no such mark column. Reload the page.`);
      assert(value <= column.fullMarks, `${student.name}: ${subject.titleEn} ${column.label} cannot be more than ${column.fullMarks}`);
      assert(hasTwoDecimals(value), `${student.name}: ${subject.titleEn} ${column.label} can have at most two decimal places`);
    };

    // `marks` is the written mark's name in older clients.
    const theory = entry.theory === undefined ? entry.marks : entry.theory;
    check(columns.get('TH'), theory ?? null);
    for (const [field, value] of Object.entries(entry.internal || {})) check(columns.get(field), value);
    merged.set(key, entryAfter(subject.columns, merged.get(key) || entryFromRow(existing.get(key)), { ...entry, theory }));
  }

  for (const [key, next] of merged) {
    const [studentId, subjectId] = key.split(':');
    const row = existing.get(key);
    const before = entryFromRow(row);
    if (sameEntry(before, next) && !(row && row.marks !== undefined && row.marks !== null)) continue;
    const filter = { exam: exam._id, student: studentId, subject: subjectId };
    if (next.theory === null && !Object.keys(next.internal).length && !next.absent) {
      if (row) operations.push({ deleteOne: { filter } });
      continue;
    }
    const line = subjectLine(subjects.get(subjectId), next);
    operations.push({
      updateOne: {
        filter,
        update: {
          $set: {
            school: actor.school,
            theory: next.theory,
            internal: next.internal,
            total: line.entered ? line.obtained : null,
            absent: next.absent,
            enteredBy: actor.id,
            enteredByRole: actor.role,
          },
          // Old single-number rows move into `theory`.
          $unset: { marks: '' },
          ...(row ? {
            $push: {
              revisions: {
                $each: [{ at: new Date(), by: row.enteredBy || null, byRole: row.enteredByRole || '', theory: before.theory, internal: before.internal, absent: before.absent }],
                $slice: -MAX_REVISIONS,
              },
            },
          } : {}),
        },
        upsert: true,
      },
    });
  }

  return operations;
}

/**
 * Who enters each subject's marks in one grade's exam, for Manage Exams >
 * Teachers. Read-only here: it is the Teachers page's subject-teacher list
 * (the only source of internal-exam mark entry), shown per subject.
 */
export async function listExamTeachers(actor, { exam: examId }) {
  requireSchoolAdmin(actor);
  await ready();
  const exam = await loadExam(actor, examId);
  const [subjects, rows, activeIds] = await Promise.all([
    gradeSubjects(actor, exam.grade),
    subjectTeacherRows(actor, { grade: exam.grade }).select('teacher subject').lean(),
    teacherIdsAtSchool(actor.school),
  ]);
  const active = new Set(activeIds.map(String));
  const teacherIds = [...new Set(rows.map((row) => String(row.teacher)).filter((id) => active.has(id)))];
  const teachers = teacherIds.length
    ? await Teacher.find({ _id: { $in: teacherIds } }).select('name').sort({ name: 1, _id: 1 }).lean()
    : [];
  const nameOf = new Map(teachers.map((teacher) => [String(teacher._id), teacher.name]));
  return {
    exam: serializeExam(exam),
    subjects: subjects.map((row) => {
      const id = String(row._id);
      const ids = [...new Set(rows.filter((item) => String(item.subject) === id).map((item) => String(item.teacher)))]
        .filter((teacherId) => nameOf.has(teacherId));
      return { id, code: row.code, titleEn: row.titleEn, titleNe: row.titleNe || '', teachers: ids.map((teacherId) => ({ id: teacherId, name: nameOf.get(teacherId) })) };
    }),
  };
}

/**
 * Marks in unpinned, unpublished exams that a new structure would no longer
 * fit: of one grade, or of every grade when `gradeName` is null. `subject`
 * checks one subject as it would be saved; `withDefault` reads the default
 * splits even in an exam that does not use them yet.
 */
async function schemeConflicts(actor, gradeName, nextScheme, { examIds, subject = null, withDefault = false } = {}) {
  const exams = await InternalExam.find({
    school: actor.school, ...(gradeName ? { grade: gradeName } : {}), publishedAt: null,
    ...(examIds ? { _id: { $in: examIds } } : { markScheme: null }),
  }).select('name grade fullMarks subjectFullMarks subjectDefaults').lean();
  if (!exams.length) return [];
  const rows = await InternalExamMark.find({ school: actor.school, exam: { $in: exams.map((exam) => exam._id) }, ...(subject ? { subject: subject._id } : {}) })
    .select('exam subject marks theory internal absent').lean();
  if (!rows.length) return [];
  const subjectRows = await CasSubject.find({ school: actor.school, _id: { $in: [...new Set(rows.map((row) => String(row.subject)))] } })
    .select('titleEn titleNe grade internalMarks').lean();
  const subjectById = new Map(subjectRows.map((row) => [String(row._id), row]));
  const examById = new Map(exams.map((exam) => [String(exam._id), exam]));
  const problems = new Map();
  for (const row of rows) {
    const exam = examById.get(String(row.exam));
    const subjectRow = subject || subjectById.get(String(row.subject)) || { _id: row.subject };
    const structure = currentStructure(nextScheme, exam, subjectRow, withDefault || Boolean(exam.subjectDefaults));
    for (const reason of entryConflicts(structure, entryFromRow(row))) {
      const title = subjectRow.titleEn || 'a subject';
      const key = `${gradeName ? '' : `${exam.grade} `}${exam.name} · ${title}: ${reason}`;
      problems.set(key, (problems.get(key) || 0) + 1);
    }
  }
  return [...problems].map(([text, count]) => `${text} (${count} student${count === 1 ? '' : 's'})`);
}

/** The school-wide marks structure for Manage Exams (null until saved). School admin only. */
export async function getScheme(actor) {
  requireSchoolAdmin(actor);
  await ready();
  return { scope: 'SCHOOL', scheme: serializeScheme(await loadSchoolScheme(actor)) };
}

/**
 * Save the school-wide marks structure. It applies at once to every exam of
 * every grade that has not been published; published exams keep theirs.
 * Refused while marks already entered would no longer fit (a removed field,
 * or full marks lowered below a typed mark).
 */
export async function saveScheme(actor, input) {
  requireSchoolAdmin(actor);
  await ready();
  const data = schemeInput.parse(input);

  const problems = [];
  const label = (name, list) => list.map((text) => `${name}: ${text}`);
  problems.push(...label('Default', structureProblems(data.default, { totalFullMarks: data.default.totalFullMarks })));
  assert(!problems.length, problems.join(' '));

  const next = { default: cleanStructure(data.default), subjects: [] };
  const conflicts = await schemeConflicts(actor, null, next);
  assert(
    !conflicts.length,
    `Marks already entered would not fit this structure. Correct or clear them first, or keep the old full marks: ${conflicts.slice(0, 6).join('; ')}${conflicts.length > 6 ? '; …' : ''}`,
    409,
  );

  const current = await loadSchoolScheme(actor);
  assert((current?.revision || 0) === data.revision, 'Someone else changed this marks structure. Reload before saving.', 409);
  if (current) {
    const saved = await InternalMarkScheme.findOneAndUpdate(
      { _id: current._id, school: actor.school, revision: current.revision || 0 },
      {
        $set: { ...next, updatedBy: actor.id },
        $inc: { revision: 1 },
        $push: {
          history: {
            $each: [{ revision: current.revision || 0, savedAt: current.updatedAt, savedBy: current.updatedBy || null, default: current.default, subjects: current.subjects }],
            $slice: -MAX_REVISIONS,
          },
        },
      },
      { new: true, runValidators: true },
    ).lean();
    assert(saved, 'Someone else changed this marks structure. Reload before saving.', 409);
  } else {
    try {
      await InternalMarkScheme.create({ ...next, school: actor.school, grade: SCHOOL_WIDE_GRADE, revision: 1, updatedBy: actor.id });
    } catch (error) {
      assert(error?.code !== 11000, 'Someone else just saved this marks structure. Reload before saving.', 409);
      throw error;
    }
  }
  return getScheme(actor);
}

/**
 * A once-published exam keeps the structure it was published with. This
 * switches an unpublished one back to the grade's current structure (and one
 * with marks from before the default splits onto those), after
 * checking its marks fit.
 */
export async function useCurrentScheme(actor, { exam: examId }) {
  requireSchoolAdmin(actor);
  await ready();
  const exam = await loadExam(actor, examId);
  assert(!exam.publishedAt, 'Unpublish the results before changing the marks structure', 409);
  if (!exam.markScheme && exam.subjectDefaults) return serializeExam(exam);
  const scheme = await loadScheme(actor, exam.grade);
  const conflicts = await schemeConflicts(actor, exam.grade, scheme, { examIds: [exam._id], withDefault: true });
  assert(!conflicts.length, `Marks already entered would not fit the current structure: ${conflicts.slice(0, 6).join('; ')}`, 409);
  const row = await InternalExam.findOneAndUpdate({ _id: exam._id, school: actor.school, publishedAt: null }, { $set: { markScheme: null, subjectDefaults: true } }, { new: true }).lean();
  assert(row, 'The exam changed while saving. Reload and try again.', 409);
  return serializeExam(row);
}

/** Each student's attendance and extra activities for an exam, by student id. */
async function recordsFor(actor, exam, session = null) {
  const rows = await InternalExamRecord.find({ school: actor.school, exam: exam._id })
    .select('student attendance activityMarks extraActivities revision')
    .session(session)
    .lean();
  return new Map(rows.map((row) => [String(row.student), row]));
}

/** The school's extra-activity list record (null until it saves one). */
async function loadActivitySet(actor) {
  return InternalActivitySet.findOne({ school: actor.school }).lean();
}

/** The activities every internal exam of the school uses: its list, or the default eight. */
async function schoolActivities(actor) {
  return cleanActivities(activitiesOf(await loadActivitySet(actor)));
}

/** The card a parent reads, frozen at publication. */
function snapshotFor({ school, exam, year, student, record, activities = [] }) {
  const { result } = student;
  return {
    kind: 'INTERNAL',
    school: {
      name: school.name,
      address: school.address,
      schoolCode: school.schoolCode,
      iemisNumber: school.iemisNumber,
    },
    academicYear: { id: year.id, label: year.label, yearStart: year.yearStart },
    // The card's heading: the school's report title, else the exam name.
    examTitle: exam.reportTitle || exam.name,
    examName: exam.name,
    examTerm: exam.term,
    issueDate: exam.issueDate || '',
    student: {
      id: student.id,
      name: student.name,
      grade: exam.grade,
      section: student.section,
      rollNumber: student.rollNumber,
      registrationNumber: student.registrationNumber,
      iemisNumber: student.iemisNumber || '',
    },
    // Each line carries TH and INT (marks, grade, grade point, field marks).
    subjects: result.subjects,
    split: result.split,
    fullMarks: result.fullMarks,
    obtained: result.obtained,
    percent: result.percent,
    gpa: result.gpa,
    attendance: normalizeAttendance(record?.attendance),
    // The school's activities with each mark out of its full marks, frozen
    // with the card. `extraActivities` stays for cards read by older code.
    activities: activityLines(activities, record),
    extraActivities: normalizeExtraActivities(record?.extraActivities),
  };
}

/**
 * Published report cards only, for Published Results and its print page:
 * a grade's cards for a year (optionally one exam), or exactly `ids`. Always
 * read from the frozen rows, so a card stays viewable after its exam is
 * renamed; unpublishing deletes the rows, so it disappears here at once.
 * Section and search filters run on the live student details (casBranding).
 */
export async function listPublishedCards(actor, { academicYear = '', grade: gradeName = '', exam = '', ids = [] } = {}) {
  requireSchoolAdmin(actor);
  await ready();
  const validIds = [...new Set(ids)].filter((id) => /^[a-f\d]{24}$/i.test(id)).slice(0, 500);
  let filter;
  if (validIds.length) {
    filter = { school: actor.school, _id: { $in: validIds } };
  } else {
    assert(/^[a-f\d]{24}$/i.test(academicYear) && gradeName, 'Choose an academic year and grade');
    filter = { school: actor.school, academicYear, grade: gradeName, ...(/^[a-f\d]{24}$/i.test(exam) ? { exam } : {}) };
  }
  const rows = await InternalExamReport.find(filter).sort({ publishedAt: -1 }).lean();
  // Exams list in the order the school created them (there is no term order).
  const examRows = rows.length
    ? await InternalExam.find({ school: actor.school, _id: { $in: [...new Set(rows.map((row) => String(row.exam)))] } }).select('createdAt').lean()
    : [];
  const createdAt = new Map(examRows.map((row) => [String(row._id), row.createdAt]));
  return rows.map((row) => ({
    _id: String(row._id),
    id: String(row._id),
    kind: 'INTERNAL',
    status: 'PUBLISHED',
    school: String(row.school),
    student: String(row.student),
    exam: String(row.exam),
    grade: row.grade,
    examCreatedAt: createdAt.get(String(row.exam)) || null,
    snapshot: row.snapshot,
    publishedAt: row.publishedAt,
  }));
}

/**
 * Report cards for an exam: the published ones when published, otherwise a
 * live preview built the same way publishing would build them.
 */
export async function loadCards(actor, { exam: examId, section = '' }) {
  await ready();
  requireSchoolAdmin(actor);
  const exam = await loadExam(actor, examId);
  if (exam.publishedAt) {
    const rows = await InternalExamReport.find({ school: actor.school, exam: exam._id }).lean();
    return rows
      .filter((row) => !section || row.snapshot?.student?.section === section)
      .map((row) => ({ _id: String(row._id), kind: 'INTERNAL', school: String(row.school), snapshot: row.snapshot, publishedAt: row.publishedAt }));
  }
  const [school, sheet, records, activities] = await Promise.all([
    loadSchool(actor),
    buildSheet(actor, exam, { section }),
    recordsFor(actor, exam),
    schoolActivities(actor),
  ]);
  return sheet.students.map((student) => ({
    _id: student.id,
    kind: 'INTERNAL',
    school: actor.school,
    preview: true,
    snapshot: snapshotFor({ school, exam, year: sheet.year, student, record: records.get(student.id), activities }),
  }));
}

/** Who still lacks which mark: one row per student and subject, naming the parts left blank. */
function missingMarks(sheet) {
  const subjects = new Map(sheet.subjects.map((subject) => [subject.id, subject]));
  return sheet.students.flatMap((student) => student.result.subjects.filter((line) => !line.entered).map((line) => {
    const { columns } = subjects.get(line.id);
    const entry = sheet.marks[student.id]?.[line.id];
    const blank = columns.filter((column) => {
      if (column.part === 'theory') return !entry?.absent && (entry?.theory ?? null) === null;
      return (entry?.internal?.[column.key] ?? null) === null;
    });
    return {
      student: student.id,
      name: student.name,
      rollNumber: student.rollNumber || '',
      section: student.section || '',
      subject: line.id,
      subjectEn: line.titleEn,
      subjectNe: line.titleNe,
      assessed: columns.length - blank.length,
      outcomes: columns.length,
      parts: blank.map((column) => column.label),
      // Only a blank written exam can be answered with "Didn't attempt".
      examBlank: blank.some((column) => column.part === 'theory'),
    };
  }));
}

/**
 * How ready one grade's copy of the exam is. A student who takes none of its
 * subjects has no card. Nothing here is published or saved.
 */
function publishPlan(sheet) {
  const students = sheet.students.filter((student) => student.result.subjects.length);
  const withoutHours = new Set(students.flatMap((student) => student.result.needsCreditHours));
  return {
    students,
    started: students.some((student) => student.result.subjects.some((line) => line.entered || line.partial)),
    missing: missingMarks(sheet),
    needsCreditHours: sheet.subjects.filter((subject) => withoutHours.has(subject.id))
      .map(({ id, titleEn, titleNe }) => ({ id, titleEn, titleNe })),
  };
}

/** Where one grade's copy stands: its line, the plan behind it, and how many students it has. */
async function gradeStanding(actor, exam, teachers) {
  const scope = { grade: exam.grade, exam: String(exam._id), teachers };
  if (exam.publishedAt) {
    const published = await InternalExamReport.countDocuments({ school: actor.school, exam: exam._id, status: 'PUBLISHED' });
    return { line: gradeLine({ ...scope, published }), missing: [], students: published };
  }
  const [base, marks] = await Promise.all([sheetBase(actor, exam), examMarks(actor, exam)]);
  const { students, ...plan } = publishPlan(sheetOf(base, exam, marks));
  return { line: gradeLine({ ...scope, ...plan, pending: students.length }), missing: plan.missing, students: base.roster.length };
}

/**
 * How far publishing is, for the Publish results page: every grade of one
 * exam, or with `grade` that grade's check with every missing mark. Any
 * grade's copy opens the whole exam; with only a year, its newest exam. A
 * grade with no student in it is left out.
 */
export async function loadPublishing(actor, input) {
  requireSchoolAdmin(actor);
  const query = publishingQuery.parse(input);
  await ready();
  const asked = query.exam ? await loadExam(actor, query.exam) : null;
  const year = await loadAcademicYear(actor, String(asked?.academicYear || query.academicYear));
  const yearExams = () => InternalExam.find({ school: actor.school, academicYear: year.id }).sort({ createdAt: 1, _id: 1 }).lean();
  let rows = await yearExams();
  const picked = asked || rows.at(-1);
  if (!picked) return { exam: null, exams: [], grades: [] };

  const inExam = (row) => nameKey(row.name) === nameKey(picked.name);
  const copyFor = (gradeName) => rows.find((row) => inExam(row) && nameKey(row.grade) === nameKey(gradeName));
  const grades = query.grade ? [query.grade] : await schoolGrades(actor);
  const added = grades.filter((gradeName) => !copyFor(gradeName));
  if (added.length) {
    for (const gradeName of added) await syncGradeExams(actor, year, gradeName);
    rows = await yearExams();
  }
  const copies = grades.map(copyFor).filter(Boolean);
  const [teacherRows, activeIds] = await Promise.all([
    subjectTeacherRows(actor, { grade: { $in: grades } }).select('teacher subject').lean(),
    teacherIdsAtSchool(actor.school),
  ]);
  const teachers = await teachersBySubject(teacherRows, activeIds);
  const standings = await Promise.all(copies.map((exam) => gradeStanding(actor, exam, teachers)));

  if (query.grade) {
    assert(copies.length, 'Exam not found', 404);
    const [{ line, missing }] = standings;
    return {
      ...line,
      name: copies[0].name,
      issueDate: copies[0].issueDate || '',
      alreadyPublished: line.published,
      missing,
    };
  }
  const names = new Map();
  for (const row of rows) if (!names.has(nameKey(row.name))) names.set(nameKey(row.name), row);
  return {
    exam: { id: String(picked._id), name: picked.name, issueDate: picked.issueDate || '', academicYear: String(year.id) },
    exams: [...names.values()].map((row) => ({ id: String(inExam(row) ? picked._id : row._id), name: row.name })),
    grades: standings.filter(({ students, line }) => students || line.published).map(({ line }) => line),
  };
}

/**
 * Publish one grade's results. All its cards go out together or none do, and
 * a mark saved at that moment waits and is then refused (holdExam).
 */
export async function publishExam(actor, { exam: examId }) {
  requireSchoolAdmin(actor);
  await ready();
  const exam = await loadExam(actor, examId);
  assert(!exam.publishedAt, 'These results are already published', 409);
  const [school, base, activities] = await Promise.all([loadSchool(actor), sheetBase(actor, exam), schoolActivities(actor)]);

  const { cards, alerted } = await mongoose.connection.transaction(async (session) => {
    const held = await holdExam(actor, exam, session);
    assert(held, 'These results are already published', 409);
    const sheet = sheetOf(base, held, await examMarks(actor, held, session));
    assert(sheet.students.length, 'No students are enrolled in this grade', 409);
    const { students, missing, needsCreditHours } = publishPlan(sheet);
    assert(students.length, `No subject of ${exam.grade} is in the internal exam. Switch them on in Subjects first.`, 409);
    assert(!missing.length, `${missing.length} mark${missing.length === 1 ? ' is' : 's are'} still missing. Enter ${missing.length === 1 ? 'it' : 'them'}, or NG if the student didn't attempt the exam, before publishing.`, 409);
    assert(!needsCreditHours.length, creditHoursMessage(needsCreditHours), 409);

    const records = await recordsFor(actor, held, session);
    const before = await cardsAlertedBefore({ exam: exam._id, students: students.map((student) => student.id) }, session);
    const now = new Date();
    await InternalExamReport.deleteMany({ school: actor.school, exam: exam._id }, { session });
    const saved = await InternalExamReport.insertMany(students.map((student) => ({
      ...(before.has(student.id) ? { _id: before.get(student.id).card } : {}),
      school: actor.school,
      academicYear: sheet.year.id,
      exam: exam._id,
      grade: exam.grade,
      student: student.id,
      examTerm: exam.term,
      snapshot: snapshotFor({ school, exam: held, year: sheet.year, student, record: records.get(student.id), activities }),
      status: 'PUBLISHED',
      publishedBy: actor.id,
      publishedAt: now,
    })), { session });
    await InternalExam.updateOne({ _id: exam._id, school: actor.school }, {
      $set: {
        publishedAt: now,
        publishedBy: actor.id,
        // Freeze the structure these results used: later edits to the grade's
        // structure must not change them, even after an unpublish.
        markScheme: { subjects: sheet.subjects.map((subject) => ({ subject: subject.id, structure: subject.structure })) },
      },
    }, { session });
    return { cards: saved, alerted: before };
  });

  await announceResults({ cards, alerted });
  return { published: cards.length };
}

/**
 * Take one grade's results down: the cards are deleted, and their alerts leave
 * every bell until the results are published again (resultAlerts).
 */
export async function unpublishExam(actor, { exam: examId }) {
  requireSchoolAdmin(actor);
  await ready();
  const exam = await loadExam(actor, examId);
  // Published before structures existed: keep reading it as one theory mark.
  const pin = exam.markScheme || !exam.publishedAt ? {} : {
    markScheme: {
      subjects: (await gradeSubjects(actor, exam.grade)).map((row) => ({ subject: row._id, structure: legacyStructure(subjectFullMarks(exam, row._id)) })),
    },
  };
  // An unpublished exam is editable again in every way (owner, 2026-11-19),
  // so it goes back to the current Assessment structure when its marks fit.
  // When they do not, it keeps its published structure until the school
  // corrects them and chooses "Use current structure" in Manage Exams.
  const unpublished = await mongoose.connection.transaction(async (session) => {
    const cards = await InternalExamReport.find({ school: actor.school, exam: exam._id }).select('snapshot').session(session).lean();
    await putAwayAlerts(cards, exam._id, session);
    await InternalExamReport.deleteMany({ school: actor.school, exam: exam._id }, { session });
    await InternalExam.updateOne({ _id: exam._id, school: actor.school }, { $set: { publishedAt: null, publishedBy: null, ...pin } }, { session });
    return cards.length;
  });
  let follow = !(exam.markScheme || pin.markScheme);
  if (exam.markScheme) {
    // Checked once unpublished: the conflict check reads unpublished exams only.
    const scheme = await loadScheme(actor, exam.grade);
    if (!(await schemeConflicts(actor, exam.grade, scheme, { examIds: [exam._id] })).length) {
      await InternalExam.updateOne({ _id: exam._id, school: actor.school, publishedAt: null }, { $set: { markScheme: null } });
      follow = true;
    }
  }
  return { unpublished, followsCurrentStructure: follow };
}

/**
 * Attendance and extra activities for an internal exam: one row per student
 * on the grade's roster, in the shape the Attendance & Activities screen
 * edits. School admin only, like publishing. Locked while published.
 */
async function buildRecordTable(actor, exam, { section = '' } = {}) {
  const year = await loadAcademicYear(actor, String(exam.academicYear));
  const [roster, records, activities] = await Promise.all([
    loadStudents(actor, { grade: exam.grade, yearStart: year.yearStart, history: Boolean(exam.publishedAt) }),
    recordsFor(actor, exam),
    schoolActivities(actor),
  ]);
  const locked = Boolean(exam.publishedAt);
  return {
    year,
    roster,
    records,
    activities,
    table: {
      exam: { id: String(exam._id), name: exam.name, published: locked },
      grade: exam.grade,
      section,
      canRecord: actor.role === 'SCHOOL_ADMIN',
      // The school's activity columns, each with its full marks.
      activities,
      students: roster
        .filter((student) => !section || student.section === section)
        .map((student) => serializeRecordRow(student, records.get(student.id), locked, activities)),
    },
  };
}

function serializeRecordRow(student, record, locked, activities) {
  return {
    student: { id: student.id, name: student.name, rollNumber: student.rollNumber || '', section: student.section || '' },
    attendance: normalizeAttendance(record?.attendance),
    // A mark (number), text saved before activities had marks, or null.
    activityMarks: activityValues(activities, record),
    revision: record?.revision ?? 0,
    locked,
  };
}

export async function loadRecords(actor, { exam: examId, section = '' }) {
  requireSchoolAdmin(actor);
  await ready();
  const exam = await loadExam(actor, examId);
  const sections = await loadGradeSections(actor, exam.grade);
  assert(!section || sections.includes(section), 'Choose a section configured for this grade');
  const { table } = await buildRecordTable(actor, exam, { section });
  return table;
}

/**
 * The school's extra-activity list for Manage Exams → Extra Activities: its
 * own, or the default eight (`saved: false`) until it saves one.
 */
export async function getActivities(actor) {
  requireSchoolAdmin(actor);
  await ready();
  const set = await loadActivitySet(actor);
  return { saved: Boolean(set), revision: set?.revision || 0, fields: cleanActivities(activitiesOf(set)) };
}

/**
 * Save the school's activity list. It applies at once to every internal exam
 * not yet published; published cards keep the list they were published with.
 * Refused while a mark already entered would be above a lowered full marks.
 * A removed activity's marks are kept on the records but no longer shown.
 */
export async function saveActivities(actor, input) {
  requireSchoolAdmin(actor);
  await ready();
  const data = activitiesInput.parse(input);
  const problems = activityProblems(data.fields);
  assert(!problems.length, problems.join(' '));
  const fields = cleanActivities(data.fields);

  const openExams = await InternalExam.find({ school: actor.school, publishedAt: null }).select('name grade').lean();
  if (openExams.length) {
    const examById = new Map(openExams.map((exam) => [String(exam._id), exam]));
    const rows = await InternalExamRecord.find({ school: actor.school, exam: { $in: openExams.map((exam) => exam._id) } })
      .select('exam activityMarks extraActivities').lean();
    const conflicts = new Map();
    for (const row of rows) {
      for (const field of fields) {
        const value = activityValue(row, field.id);
        if (typeof value === 'number' && value > field.fullMarks) {
          const exam = examById.get(String(row.exam));
          const key = `${exam.grade} ${exam.name} · ${field.name}: a mark of ${value} is above the new ${field.fullMarks}`;
          conflicts.set(key, (conflicts.get(key) || 0) + 1);
        }
      }
    }
    const list = [...conflicts].map(([text, count]) => `${text} (${count} student${count === 1 ? '' : 's'})`);
    assert(!list.length, `Marks already entered would not fit: ${list.slice(0, 6).join('; ')}${list.length > 6 ? '; …' : ''}. Correct them first, or keep the old full marks.`, 409);
  }

  const current = await loadActivitySet(actor);
  assert((current?.revision || 0) === data.revision, 'Someone else changed the activities. Reload before saving.', 409);
  if (current) {
    const saved = await InternalActivitySet.findOneAndUpdate(
      { _id: current._id, school: actor.school, revision: current.revision || 0 },
      { $set: { fields, updatedBy: actor.id }, $inc: { revision: 1 } },
      { new: true, runValidators: true },
    ).lean();
    assert(saved, 'Someone else changed the activities. Reload before saving.', 409);
  } else {
    try {
      await InternalActivitySet.create({ school: actor.school, fields, revision: 1, updatedBy: actor.id });
    } catch (error) {
      assert(error?.code !== 11000, 'Someone else just saved the activities. Reload before saving.', 409);
      throw error;
    }
  }
  return getActivities(actor);
}

const sortKeys = (object) => Object.fromEntries(Object.entries(object).sort(([a], [b]) => a.localeCompare(b)));
const PUBLISHED_RECORDS_MESSAGE = 'Results are published. Unpublish them to change attendance or extra activities.';

/** Every checked row is saved or none is, and never while the results go out (holdExam). */
async function writeRecords(actor, exam, year, changes) {
  try {
    await mongoose.connection.transaction(async (session) => {
      assert(await holdExam(actor, exam, session), PUBLISHED_RECORDS_MESSAGE, 409);
      for (const { student, record, attendance, activityMarks, keptText } of changes) {
        const payload = {
          grade: exam.grade,
          studentName: student.name,
          attendance,
          activityMarks,
          extraActivities: keptText,
          recordedBy: actor.id,
          recordedByName: actor.name || '',
        };
        if (record) {
          const saved = await InternalExamRecord.findOneAndUpdate(
            { _id: record._id, school: actor.school, revision: record.revision ?? 0 },
            { $set: payload, $inc: { revision: 1 } },
            { returnDocument: 'after', runValidators: true, session },
          ).lean();
          assert(saved, `${student.name}'s record changed while saving. Reload before saving.`, 409);
        } else {
          await InternalExamRecord.create([{
            ...payload, school: actor.school, academicYear: year.id, exam: exam._id, student: student.id, revision: 1,
          }], { session });
        }
      }
    });
  } catch (error) {
    // Two people saving the same new student at once: the unique index wins.
    assert(error?.code !== 11000, 'Someone else just saved one of these students. Reload before saving.', 409);
    throw error;
  }
}

export async function saveRecords(actor, input) {
  requireSchoolAdmin(actor);
  await ready();
  const data = recordsInput.parse(input);
  const exam = await loadExam(actor, data.exam);
  assert(!exam.publishedAt, PUBLISHED_RECORDS_MESSAGE, 409);
  const section = data.section || '';
  if (section) {
    const sections = await loadGradeSections(actor, exam.grade);
    assert(sections.includes(section), 'Choose a section configured for this grade');
  }
  const { year, roster, records, activities } = await buildRecordTable(actor, exam);
  const rosterById = new Map(roster.map((student) => [student.id, student]));
  const activityById = new Map(activities.map((field) => [field.id, field]));

  // Check every row before writing any, so a stale row saves nothing.
  const changes = [];
  for (const row of data.rows) {
    const student = rosterById.get(row.student);
    assert(student, 'Every student must be enrolled in this grade for the exam\'s academic year', 409);
    assert(!section || student.section === section, `${student.name} is not in the selected section`, 409);
    const record = records.get(student.id);
    const attendance = normalizeAttendance(row.attendance);
    assert(
      attendance.workingDays == null || attendance.presentDays == null || attendance.presentDays <= attendance.workingDays,
      `${student.name}'s present days cannot be more than the working days`,
    );
    // Every activity the school lists, as a mark within its full marks or
    // blank. Activities left out of the request keep their saved mark.
    const activityMarks = {};
    for (const field of activities) {
      const saved = activityValue(record, field.id);
      if (typeof saved === 'number') activityMarks[field.id] = saved;
    }
    for (const [id, value] of Object.entries(row.activityMarks || {})) {
      const field = activityById.get(id);
      assert(field, 'An activity in this table is no longer on the school\'s list. Reload the page.', 409);
      if (value === null) {
        delete activityMarks[id];
        continue;
      }
      assert(value <= field.fullMarks, `${student.name}: ${field.name} cannot be more than ${field.fullMarks}`);
      assert(Math.abs(Math.round(value * 100) - value * 100) < 1e-6, `${student.name}: ${field.name} can have at most two decimal places`);
      activityMarks[id] = value;
    }
    const savedMarks = Object.fromEntries(activities
      .map((field) => [field.id, activityValue(record, field.id)])
      .filter(([, value]) => typeof value === 'number'));
    // Until the exam is published everything stays editable (owner,
    // 2026-11-19); publishing is the only lock (asserted above).
    const changed = JSON.stringify(attendance) !== JSON.stringify(normalizeAttendance(record?.attendance)) ||
      JSON.stringify(sortKeys(activityMarks)) !== JSON.stringify(sortKeys(savedMarks)) ||
      // An old text value the person replaced or cleared.
      activities.some((field) => typeof activityValue(record, field.id) === 'string' && Object.hasOwn(row.activityMarks || {}, field.id));
    if (!changed) continue;
    assert(
      (record?.revision ?? 0) === row.revision,
      `${student.name}'s record changed while you were working. Reload before saving.`,
      409,
    );
    // Old text values stay until a mark replaces them or they are cleared.
    const keptText = Object.fromEntries(activities
      .filter((field) => typeof activityValue(record, field.id) === 'string' && !Object.hasOwn(row.activityMarks || {}, field.id))
      .map((field) => [field.id, activityValue(record, field.id)]));
    changes.push({ student, record, attendance, activityMarks, keptText });
  }

  if (changes.length) await writeRecords(actor, exam, year, changes);

  const { table } = await buildRecordTable(actor, exam, { section });
  return { saved: changes.length, table };
}
