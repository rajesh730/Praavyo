import mongoose from 'mongoose';
import connectDB from '@pravyo/db';
import { EXAMINED_FILTER, studentTakesSubject } from '@pravyo/core/subjectScope';
import Student from '@pravyo/db/models/Student';
import CasSubject from '@pravyo/db/models/cas/CasSubject';
import CasLearningOutcome from '@pravyo/db/models/cas/CasLearningOutcome';
import CasAssessment from '@pravyo/db/models/cas/CasAssessment';
import CasReport from '@pravyo/db/models/cas/CasReport';
import CasStudentRecord from '@pravyo/db/models/cas/CasStudentRecord';
import CasThemeExam from '@pravyo/db/models/cas/CasThemeExam';
import CasExam from '@pravyo/db/models/cas/CasExam';
import ensureCasIndexes from '../shared/casIndexes.js';
import { assert, requireSchoolAdmin } from '../http/casAccess.js';
import {
  reportInput, gradePublishInput, gradeResultsQuery, reportCardsQuery,
  examUnpublishInput,
  examPublishingQuery,
  examPublishingAction,
  WHOLE_YEAR_EXAM,
} from '../validation/casValidation.js';
import { subjectResult, consolidate, getAcceptedLevel } from '@pravyo/core/casResults';
import {
  subjectResultSheet, finalResult, subjectsNeedingCreditHours, usesResultSheet, RESULT_SHEET_UNAVAILABLE,
} from '../assessment/casResultSheet.js';
import { groupThemes, themeIdentity } from '../assessment/casSheetService.js';
import { notAttemptedByStudent } from '../assessment/casNotAttempted.js';
import { holdMarks } from '../assessment/casMarksGate.js';
import { announceResults, cardsAlertedBefore, putAwayAlerts } from './resultAlerts.js';
import { gradeLine } from './publishStatus.js';
import { examTeachersBySubject } from '../exams/casTeacherAssignmentService.js';
import {
  normalizeAttendance,
  normalizeExtraActivities,
} from '@pravyo/core/casSupplementary';
import { loadSchool, loadAcademicYear, loadStudents } from '../shared/casContext.js';
import { sectionsForGrade } from '../assessment/casSections.js';
import { parseBsNumeric } from '@pravyo/core/nepaliDate';
import { creditHoursMessage } from '@pravyo/core/casGrading';
import { DEFAULT_CAS_EXAM_TERM, normalizeExamTitle } from '@pravyo/core/casExamTerms';
import { assessmentExamFilter, examsThroughSelected, resultScopeKey } from '../exams/casExamScope.js';
import { loadReportBranding, withBranding } from './casBranding.js';

/** A BS issue date the school typed, checked to be a real calendar date. */
function checkedIssueDate(value) {
  if (!value) return null;
  const parsed = parseBsNumeric(value);
  assert(parsed, `${value} is not a valid B.S. date. Write it as YYYY/MM/DD, e.g. 2083/06/08.`, 400);
  return parsed.bs;
}

/**
 * Report-card wording is configured with its exam in Manage Exams, never per
 * publish run. The issue date is only ever the exam's own; the whole-year
 * result, which has no exam, takes the latest exam's.
 */
async function examReportPresentation(actor, year, exam, fallbackTitle) {
  if (exam) {
    return { examTitle: exam.reportTitle || exam.name, issueDate: checkedIssueDate(exam.issueDate) };
  }
  const latest = await CasExam.findOne({
    school: actor.school,
    academicYear: year.id,
    status: { $in: ['ACTIVE', 'ARCHIVED'] },
    mergedInto: { $exists: false },
    issueDate: { $nin: ['', null] },
  }).sort({ createdAt: -1, _id: -1 }).select('issueDate').lean();
  return { examTitle: fallbackTitle, issueDate: checkedIssueDate(latest?.issueDate) };
}

/** A card is never printed without the exam's issue date. */
function assertIssueDate(presentation, exam) {
  assert(
    presentation.issueDate,
    exam
      ? `Set the issue date for ${exam.name} in Manage Exams before publishing its report cards.`
      : 'Set an issue date on an exam in Manage Exams before publishing the whole-year report cards.',
    409,
  );
}

function resultKey(data) {
  return resultScopeKey(data) || DEFAULT_CAS_EXAM_TERM;
}

function withReportTerm(scope, term = DEFAULT_CAS_EXAM_TERM, examId, resultMode = 'EXAM', includePrevious = false, themeAssignmentIds) {
  if (resultMode === 'MERGED') return { ...scope, resultKey: 'MERGED' };
  if (themeAssignmentIds?.length && examId) {
    // A report generated before manual theme selection used the selected exam
    // (or its legacy cumulative key). Treat it as the same terminal result so
    // a new UI cannot duplicate an already published card.
    return {
      ...scope,
      $or: [
        { resultKey: `THEMES:${examId}` },
        { resultKey: String(examId) },
        { resultKey: `CUMULATIVE:${examId}` },
        { resultKey: { $exists: false }, exam: examId },
      ],
    };
  }
  if (includePrevious && examId) return { ...scope, resultKey: `CUMULATIVE:${examId}` };
  if (examId) return { ...scope, $or: [
    { resultKey: String(examId) },
    { resultKey: { $exists: false }, exam: examId },
  ] };
  return term === DEFAULT_CAS_EXAM_TERM
    ? { ...scope, $or: [{ examTerm: term }, { examTerm: { $exists: false } }] }
    : { ...scope, examTerm: term };
}

async function resolveExamIds(actor, { academicYear, examId, includePrevious = false, resultMode = 'EXAM' }) {
  if (resultMode === 'MERGED' || !examId) return [];
  if (!includePrevious) return [examId];
  const exams = await CasExam.find({
    school: actor.school,
    academicYear,
    mergedInto: { $exists: false },
  }).sort({ createdAt: 1, _id: 1 }).select('_id').lean();
  const ids = examsThroughSelected(exams, examId);
  assert(ids.length > 0, 'Exam unavailable for this grade and year', 404);
  return ids;
}

/**
 * A report may reuse marks from any explicitly chosen theme assignment. The
 * assignment, rather than an exam name or creation date, is the durable source
 * of truth for where that theme's marks came from.
 */
async function resolveThemeAssignments(actor, { academicYear, grade, themeAssignmentIds }) {
  if (!themeAssignmentIds?.length) return null;
  const ids = [...new Set(themeAssignmentIds.map(String))];
  assert(ids.length === themeAssignmentIds.length, 'A theme was selected more than once', 400);
  const rows = await CasThemeExam.find({
    _id: { $in: ids },
    school: actor.school,
    academicYear,
    grade,
  }).select('_id exam subject themeKey').lean();
  assert(rows.length === ids.length, 'One or more selected themes are unavailable for this grade and academic year', 404);
  return rows;
}

function selectedThemeAssessmentFilter(assignments, curriculum) {
  const outcomeIdsByExam = new Map();
  for (const assignment of assignments) {
    const subject = curriculum.find(({ subject: row }) => String(row._id) === String(assignment.subject));
    const theme = subject?.themes.find((row) => row.key === assignment.themeKey);
    if (!theme?.outcomes?.length) continue;
    const examId = String(assignment.exam);
    if (!outcomeIdsByExam.has(examId)) outcomeIdsByExam.set(examId, []);
    outcomeIdsByExam.get(examId).push(...theme.outcomes.map((outcome) => outcome._id));
  }
  return {
    $or: [...outcomeIdsByExam].map(([exam, outcome]) => ({ exam, outcome: { $in: outcome } })),
  };
}

function selectedThemeScope(assignments, curriculum) {
  return assignments.map((assignment) => {
    const subject = curriculum.find(({ subject: row }) => String(row._id) === String(assignment.subject));
    const theme = subject?.themes.find((row) => row.key === assignment.themeKey);
    return {
      assignment: String(assignment._id),
      sourceExam: String(assignment.exam),
      subject: String(assignment.subject),
      subjectTitle: subject?.subject?.titleEn || '',
      themeKey: assignment.themeKey,
      themeTitle: theme?.titleEn || theme?.titleNe || assignment.themeKey,
    };
  });
}

function resultAssessmentFilter(data, examIds = []) {
  return assessmentExamFilter({ ...data, examIds });
}

/**
 * Progress reports and publication to the Pravyo parent dashboard.
 *
 * A published report holds a SNAPSHOT, not a live view. Once published, what a
 * guardian sees must not move because a teacher recorded another outcome the
 * next week — so publication freezes the figures, and a published report's
 * results are locked against further edits.
 */

/**
 * A grade's subjects, each with its active themes and their outcomes in book
 * order.
 *
 * Exam assignments determine current coverage; stored outcomes keep marks
 * visible in merged results even if an assignment is later adjusted.
 */
async function loadGradeCurriculum(actor, grade, {
  academicYear, examId, examIds = [], resultMode = 'EXAM', themeAssignments,
} = {}) {
  const [subjects, outcomes] = await Promise.all([
    CasSubject.find({ school: actor.school, grade, status: 'ACTIVE', ...EXAMINED_FILTER })
      .sort({ sequence: 1, titleEn: 1 })
      .lean(),
    CasLearningOutcome.find({ school: actor.school, grade, status: 'ACTIVE' })
      .sort({ sequence: 1, _id: 1 })
      .lean(),
  ]);

  const assignments = themeAssignments || (academicYear && (examId || resultMode === 'MERGED')
    ? await CasThemeExam.find({
        school: actor.school,
        academicYear,
        grade,
        ...(resultMode !== 'MERGED' && examId ? { exam: { $in: examIds.length ? examIds : [examId] } } : {}),
      }).select('_id exam subject themeKey').lean()
    : []);
  const assigned = new Map();
  for (const assignment of assignments) {
    const key = String(assignment.subject);
    if (!assigned.has(key)) assigned.set(key, new Set());
    assigned.get(key).add(assignment.themeKey);
  }

  return subjects.map((subject) => {
    const own = outcomes.filter((o) => String(o.subject) === String(subject._id));
    const themes = groupThemes(own, subject)
      .filter((theme) => theme.outcomeCount > 0)
      .filter((theme) => !academicYear || (!examId && resultMode !== 'MERGED') || assigned.get(String(subject._id))?.has(theme.key))
      .map((theme) => ({
        key: theme.key,
        titleEn: theme.titleEn || '',
        titleNe: theme.titleNe || '',
        sequence: theme.sequence || null,
        sent: Boolean(assigned.get(String(subject._id))?.has(theme.key)),
        outcomes: own.filter((o) => themeIdentity(o) === theme.key),
      }));
    return { subject, themes };
  });
}

/**
 * One student's result from already-loaded curriculum and attempts.
 * Pure over its inputs; saves nothing.
 *
 * `notAttempted` holds the ids of the subjects the school or teacher marked
 * "Didn't attempt" for this student: those are NG. Any other subject without
 * marks stays without a grade, because a blank only means "not entered yet".
 * An unassessed outcome is left out; nothing is ever filled in for it.
 */
export function computeResult(curriculum, attemptsByOutcome, resultMode = 'EXAM', notAttempted = null) {
  const perSubject = curriculum.map(({ subject, themes: allThemes }) => {
    const themes = allThemes.filter((theme) => resultMode === 'MERGED'
      ? theme.outcomes.some((o) => (attemptsByOutcome[String(o._id)] || []).length > 0)
      : theme.sent || theme.outcomes.some((o) => (attemptsByOutcome[String(o._id)] || []).length > 0));
    const own = themes.flatMap((theme) => theme.outcomes);
    const result = subjectResult({
      subjectCode: subject.code,
      outcomes: own.map((o) => ({ code: String(o._id) })),
      attemptsByOutcome,
    });
    const levelOf = (o) => getAcceptedLevel(attemptsByOutcome[String(o._id)] || []);
    // The step-wise sheet: theme rows, pooled subject percentage, then the
    // grade point from page 6 of the evaluation record.
    const sheet = subjectResultSheet({
      creditHours: subject.creditHours ?? null,
      countsInGpa: subject.countsInGpa,
      notAttempted: Boolean(notAttempted?.has(String(subject._id))),
      themes: themes.map((theme) => ({ ...theme, levels: theme.outcomes.map(levelOf) })),
    });

    return {
      subjectId: String(subject._id),
      ...result,
      ...(sheet.notAttempted ? { notAttempted: true } : {}),
      ...(sheet.countsInGpa ? {} : { countsInGpa: false }),
      titleEn: subject.titleEn,
      titleNe: subject.titleNe || '',
      creditHours: sheet.creditHours,
      gradePoint: sheet.gradePoint,
      grade: sheet.grade,
      remarkEn: sheet.remarkEn,
      remarkNe: sheet.remarkNe,
      obtained: sheet.obtained,
      fullMarks: sheet.fullMarks,
      weightedGradePoint: sheet.weightedGradePoint,
      themes: sheet.themes,
      outcomes: own.map((o) => {
        const attempts = attemptsByOutcome[String(o._id)] || [];
        return {
          code: o.code,
          themeEn: o.themeEn || '',
          themeNe: o.themeNe || '',
          titleEn: o.titleEn || '',
          titleNe: o.titleNe || '',
          acceptedLevel: getAcceptedLevel(attempts),
          attemptCount: attempts.length,
        };
      }),
    };
  });

  return { subjects: perSubject, ...cardTotals(perSubject) };
}

/** What a card says below its subjects: the totals, and the GPA weighted by credit hours as on the book's grade sheet. */
export function cardTotals(subjects) {
  const { gpa, totalCreditHours, totalWeightedGradePoints } = finalResult(subjects);
  return { total: consolidate(subjects), gpa, totalCreditHours, totalWeightedGradePoints };
}

/** Whether there is anything to print: marks, or a subject marked "Didn't attempt". */
function hasResult(result) {
  return result.total.assessedCount > 0 || result.subjects.some((subject) => subject.notAttempted);
}

export function attemptsByOutcomeOf(assessments) {
  const grouped = new Map();
  for (const assessment of assessments) {
    const key = String(assessment.outcome);
    grouped.set(key, [...(grouped.get(key) || []), ...(assessment.attempts || [])]);
  }
  return Object.fromEntries(grouped);
}

/**
 * The part of a grade's curriculum one student actually takes: compulsory
 * subjects offered to their section, plus the optional subjects the school
 * assigned them. A student is never marked on a subject they do not take.
 */
function curriculumFor(curriculum, student) {
  return student ? curriculum.filter(({ subject }) => studentTakesSubject(subject, student)) : curriculum;
}

/** Compute one student's results for a year. Saves nothing. */
export async function buildResult(actor, {
  academicYear,
  grade,
  student,
  examId,
  resultMode = 'EXAM',
  includePrevious = false,
  examIds: suppliedExamIds,
  themeAssignments: suppliedThemeAssignments,
  themeAssignmentIds,
  studentProfile,
}) {
  requireSchoolAdmin(actor);
  await connectDB();
  const profile = studentProfile
    || await Student.findById(student).select('section subjectChoices').lean();
  const themeAssignments = suppliedThemeAssignments || await resolveThemeAssignments(actor, {
    academicYear, grade, themeAssignmentIds,
  });
  const examIds = suppliedExamIds || await resolveExamIds(actor, {
    academicYear, grade, examId, includePrevious, resultMode,
  });
  const data = { examId, includePrevious, resultMode };
  const curriculum = await loadGradeCurriculum(actor, grade, {
    academicYear, examId, examIds, resultMode, themeAssignments,
  });
  const [assessments, notAttempted] = await Promise.all([
    CasAssessment.find({
      school: actor.school,
      academicYear,
      grade,
      student,
      ...(themeAssignments
        ? selectedThemeAssessmentFilter(themeAssignments, curriculum)
        : resultAssessmentFilter(data, examIds)),
    }).lean(),
    notAttemptedByStudent({ school: actor.school, academicYear, exam: examId, grade, students: [student] }),
  ]);
  return computeResult(
    curriculumFor(curriculum, profile),
    attemptsByOutcomeOf(assessments),
    resultMode,
    notAttempted.get(String(student)),
  );
}

/**
 * The live final result for every student in a grade — what Student Result
 * shows before anything is published. Three reads for the whole grade rather
 * than three per student.
 */
export async function loadGradeResults(actor, input) {
  requireSchoolAdmin(actor);
  const data = gradeResultsQuery.parse(input);
  await connectDB();
  const year = await loadAcademicYear(actor, data.academicYear);
  const exam = data.examId ? await CasExam.findOne({ _id: data.examId, school: actor.school, academicYear: year.id, status: { $in: ['ACTIVE', 'ARCHIVED'] }, mergedInto: { $exists: false } }).lean() : null;
  assert(!data.examId || exam, 'Exam unavailable for this grade and year', 404);
  const themeAssignments = await resolveThemeAssignments(actor, {
    academicYear: year.id, grade: data.grade, themeAssignmentIds: data.themeAssignmentIds,
  });
  const examIds = await resolveExamIds(actor, { ...data, academicYear: year.id });
  if (!usesResultSheet(data.grade)) {
    return { year, grade: data.grade, resultAvailable: false, subjects: [], students: [] };
  }
  const [roster, curriculum] = await Promise.all([
    loadStudents(actor, { grade: data.grade, yearStart: year.yearStart, history: true }),
    loadGradeCurriculum(actor, data.grade, {
      academicYear: year.id, examId: data.examId, examIds, resultMode: data.resultMode, themeAssignments,
    }),
  ]);
  const ids = roster.map((student) => student.id);
  const [assessments, reports, notAttempted] = await Promise.all([
    CasAssessment.find({
      school: actor.school,
      academicYear: year.id,
      grade: data.grade,
      student: { $in: ids },
      ...(themeAssignments
        ? selectedThemeAssessmentFilter(themeAssignments, curriculum)
        : resultAssessmentFilter(data, examIds)),
    })
      .select('student outcome attempts')
      .lean(),
    CasReport.find(withReportTerm({
      school: actor.school,
      academicYear: year.id,
      student: { $in: ids },
    }, data.examTerm, data.examId, data.resultMode, data.includePrevious, data.themeAssignmentIds))
      .select('student status format examTerm publishedAt generatedAt')
      .lean(),
    notAttemptedByStudent({
      school: actor.school, academicYear: year.id, exam: data.examId, grade: data.grade, students: ids,
    }),
  ]);

  const assessmentsByStudent = new Map();
  for (const row of assessments) {
    const key = String(row.student);
    if (!assessmentsByStudent.has(key)) assessmentsByStudent.set(key, []);
    assessmentsByStudent.get(key).push(row);
  }
  const reportByStudent = new Map(reports.map((row) => [String(row.student), row]));

  return {
    year,
    grade: data.grade,
    resultAvailable: true,
    subjects: curriculum.map(({ subject }) => ({
      id: String(subject._id),
      code: subject.code,
      titleEn: subject.titleEn,
      titleNe: subject.titleNe || '',
      creditHours: subject.creditHours ?? null,
      countsInGpa: subject.countsInGpa !== false,
    })),
    students: roster.map((student) => {
      const result = computeResult(
        curriculumFor(curriculum, student),
        attemptsByOutcomeOf(assessmentsByStudent.get(student.id) || []),
        data.resultMode,
        notAttempted.get(student.id),
      );
      const report = reportByStudent.get(student.id);
      return {
        ...student,
        result: {
          ...result,
          // The per-outcome list is for the printed sheet; the screen needs
          // only the theme rows.
          subjects: result.subjects.map(({ outcomes, ...subject }) => subject),
        },
        report: report
          ? {
              id: String(report._id),
              status: report.status,
              format: report.format,
              publishedAt: report.publishedAt || null,
              generatedAt: report.generatedAt || null,
            }
          : null,
      };
    }),
  };
}

/**
 * What a report card is drawn from. The same builder feeds a published
 * snapshot and Student Result's live preview, so the card a school looks at
 * before publishing is the card the parent opens afterwards.
 */
function buildSnapshot({
  actor,
  school,
  year,
  grade,
  student,
  result,
  format,
  record,
  issueDate,
  examTerm = DEFAULT_CAS_EXAM_TERM,
  examTitle,
  examId,
  resultMode = 'EXAM',
  includePrevious = false,
  selectedThemes = [],
}) {
  return {
    examTerm,
    examTitle: examTitle || normalizeExamTitle(examTerm, examTitle),
    examId: examId || null,
    resultMode,
    includePrevious,
    selectedThemes,
    // The exam's issue date from Manage Exams, in B.S. ("2083/06/08"), printed as-is.
    issueDate: issueDate || null,
    school: {
      name: school.name,
      address: school.address,
      principalName: school.principalName,
      schoolCode: school.schoolCode,
      iemisNumber: school.iemisNumber,
      phone: school.phone,
    },
    student: {
      name: student.name,
      grade,
      rollNumber: student.rollNumber || '',
      registrationNumber: student.registrationNumber || '',
      iemisNumber: student.iemisNumber || '',
      section: student.section || '',
    },
    academicYear: { label: year.label, labelAd: year.labelAd || '', yearStart: year.yearStart },
    subjects: result.subjects,
    total: result.total,
    gpa: result.gpa,
    totalCreditHours: result.totalCreditHours,
    totalWeightedGradePoints: result.totalWeightedGradePoints,
    format,
    attendance: normalizeAttendance(record?.attendance),
    extraActivities: normalizeExtraActivities(record?.extraActivities),
    generatedBy: actor.name,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Every student's report card in a grade, ready to show or print.
 *
 * A published student gets the stored snapshot — exactly what their parent
 * sees. Everyone else gets a live preview in the chosen format, built the way
 * publishing would build it but never saved. A student with no marks, and no
 * subject marked "Didn't attempt", has no card.
 */
export async function loadGradeReportCards(actor, input) {
  requireSchoolAdmin(actor);
  const data = reportCardsQuery.parse(input);
  await connectDB();
  const year = await loadAcademicYear(actor, data.academicYear);
  const exam = data.examId ? await CasExam.findOne({ _id: data.examId, school: actor.school, academicYear: year.id, status: { $in: ['ACTIVE', 'ARCHIVED'] }, mergedInto: { $exists: false } }).lean() : null;
  assert(!data.examId || exam, 'Exam unavailable for this grade and year', 404);
  const presentation = await examReportPresentation(actor, year, exam, data.examTitle);
  const themeAssignments = await resolveThemeAssignments(actor, {
    academicYear: year.id, grade: data.grade, themeAssignmentIds: data.themeAssignmentIds,
  });
  const examIds = await resolveExamIds(actor, { ...data, academicYear: year.id });
  if (!usesResultSheet(data.grade)) {
    return { year, grade: data.grade, resultAvailable: false, students: [] };
  }
  const [school, roster, curriculum] = await Promise.all([
    loadSchool(actor),
    loadStudents(actor, { grade: data.grade, yearStart: year.yearStart, history: true }),
    loadGradeCurriculum(actor, data.grade, {
      academicYear: year.id, examId: data.examId, examIds, resultMode: data.resultMode, themeAssignments,
    }),
  ]);
  const wanted = data.students?.length ? new Set(data.students) : null;
  const sections = sectionsForGrade(school.gradeSections, data.grade);
  assert(!data.section || sections.includes(data.section), 'Choose a section configured for this grade', 400);
  const students = roster.filter((student) =>
    (!wanted || wanted.has(student.id)) && (!data.section || student.section === data.section));
  const ids = students.map((student) => student.id);
  const [assessments, reports, records, notAttempted] = await Promise.all([
    CasAssessment.find({
      school: actor.school,
      academicYear: year.id,
      grade: data.grade,
      student: { $in: ids },
      ...(themeAssignments
        ? selectedThemeAssessmentFilter(themeAssignments, curriculum)
        : resultAssessmentFilter(data, examIds)),
    })
      .select('student outcome attempts')
      .lean(),
    CasReport.find(withReportTerm({
      school: actor.school,
      academicYear: year.id,
      student: { $in: ids },
    }, data.examTerm, data.examId, data.resultMode, data.includePrevious, data.themeAssignmentIds)).lean(),
    loadResultRecords(actor, year.id, data.grade, ids, data),
    notAttemptedByStudent({
      school: actor.school, academicYear: year.id, exam: data.examId, grade: data.grade, students: ids,
    }),
  ]);
  const byStudent = (rows) => {
    const map = new Map();
    for (const row of rows) {
      const key = String(row.student);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(row);
    }
    return map;
  };
  const assessmentsByStudent = byStudent(assessments);
  const reportByStudent = new Map(reports.map((row) => [String(row.student), row]));
  const recordByStudent = records;
  const branding = (await loadReportBranding(actor.school)).get(String(actor.school));

  return {
    year,
    grade: data.grade,
    section: data.section || '',
    sections,
    resultAvailable: true,
    students: students.map((student) => {
      const identity = { id: student.id, name: student.name, rollNumber: student.rollNumber || '' };
      const stored = reportByStudent.get(student.id);
      // The student's live details print on the card (a section only when the
      // school configured it for the grade; loadStudents drops any other).
      const studentBranding = {
        ...branding,
        studentIemis: student.iemisNumber || '',
        studentName: student.name || '',
        studentRoll: student.rollNumber || '',
        studentSection: student.section || '',
      };
      if (stored?.status === 'PUBLISHED') {
        return { ...identity, status: 'PUBLISHED', report: { ...serializeReport(stored), branding: studentBranding } };
      }
      const result = computeResult(
        curriculumFor(curriculum, student),
        attemptsByOutcomeOf(assessmentsByStudent.get(student.id) || []),
        data.resultMode,
        notAttempted.get(student.id),
      );
      if (!hasResult(result)) {
        return { ...identity, status: 'NOT_ASSESSED', report: null };
      }
      return {
        ...identity,
        status: 'PREVIEW',
        coverage: result.total.coverage,
        fullyAssessed: result.total.fullyAssessed,
        report: {
          id: null,
          branding: studentBranding,
          student: student.id,
          grade: data.grade,
          status: 'PREVIEW',
          format: data.format,
          examTerm: data.examTerm,
          exam: data.examId || null,
          resultMode: data.resultMode,
          includePrevious: data.includePrevious,
          publishedAt: null,
          generatedAt: null,
          snapshot: buildSnapshot({
            actor,
            school,
            year,
            grade: data.grade,
            student: {
              ...student,
              section: sections.includes(student.section) ? student.section : '',
            },
            result,
            format: data.format, record: recordByStudent.get(student.id),
            issueDate: presentation.issueDate,
            examTerm: data.examTerm,
            examTitle: presentation.examTitle,
            examId: data.examId,
            resultMode: data.resultMode,
            includePrevious: data.includePrevious,
            selectedThemes: themeAssignments ? selectedThemeScope(themeAssignments, curriculum) : [],
          }),
        },
      };
    }),
  };
}

/**
 * Attendance and extra activities for each student's card, by student id.
 *
 * An exam's card uses the figures recorded for that exam. Until a school has
 * recorded them, it falls back to the whole-year record, which is where all
 * attendance lived before it was kept per exam. A merged result uses the
 * whole-year record.
 */
async function loadResultRecords(actor, academicYear, grade, studentIds, { examId, resultMode } = {}) {
  const exam = resultMode === 'MERGED' ? null : examId || null;
  const rows = await CasStudentRecord.find({
    school: actor.school,
    academicYear,
    grade,
    student: { $in: studentIds },
    exam: exam ? { $in: [exam, null] } : null,
  }).lean();
  const byStudent = new Map();
  for (const row of rows) {
    const key = String(row.student);
    if (!byStudent.has(key) || row.exam) byStudent.set(key, row);
  }
  return byStudent;
}

export function serializeReport(row) {
  return {
    id: String(row._id),
    student: String(row.student),
    grade: row.grade,
    exam: row.exam ? String(row.exam) : null,
    status: row.status,
    format: row.format || row.snapshot?.format || 'CLASSIC',
    examTerm: row.examTerm || row.snapshot?.examTerm || DEFAULT_CAS_EXAM_TERM,
    includePrevious: row.includePrevious ?? row.snapshot?.includePrevious ?? false,
    themeAssignmentIds: (row.themeAssignments || []).map(String),
    snapshot: row.snapshot,
    generatedAt: row.generatedAt || null,
    publishedAt: row.publishedAt || null,
  };
}

/** Create or refresh DRAFT reports for a set of students. */
export async function generateReports(actor, input) {
  requireSchoolAdmin(actor);
  const data = reportInput.parse(input);
  // CAS results stop at Grade 5, so no card is prepared above it either.
  assert(usesResultSheet(data.grade), RESULT_SHEET_UNAVAILABLE, 409);
  await connectDB();
  await ensureCasIndexes();

  const [school, year] = await Promise.all([
    loadSchool(actor),
    loadAcademicYear(actor, data.academicYear),
  ]);
  const sections = sectionsForGrade(school.gradeSections, data.grade);
  assert(!data.section || sections.includes(data.section), 'Choose a section configured for this grade', 400);
  const exam = data.examId
    ? await CasExam.findOne({ _id: data.examId, school: actor.school, academicYear: year.id, status: { $in: ['ACTIVE', 'ARCHIVED'] }, mergedInto: { $exists: false } }).lean()
    : null;
  assert(!data.examId || exam, 'Exam unavailable for this academic year', 404);
  const presentation = await examReportPresentation(actor, year, exam, data.examTitle);
  assertIssueDate(presentation, exam);
  const themeAssignments = await resolveThemeAssignments(actor, {
    academicYear: year.id, grade: data.grade, themeAssignmentIds: data.themeAssignmentIds,
  });
  const examIds = await resolveExamIds(actor, { ...data, academicYear: year.id });
  const scopeCurriculum = themeAssignments
    ? await loadGradeCurriculum(actor, data.grade, {
        academicYear: year.id,
        examId: data.examId,
        examIds,
        resultMode: data.resultMode,
        themeAssignments,
      })
    : null;
  const selectedThemes = scopeCurriculum ? selectedThemeScope(themeAssignments, scopeCurriculum) : [];
  const roster = await loadStudents(actor, {
    grade: data.grade,
    yearStart: year.yearStart,
  });
  const rosterById = new Map(roster.map((s) => [s.id, s]));
  const recordByStudent = await loadResultRecords(actor, year.id, data.grade, data.students, data);

  const created = [];
  const skipped = [];

  for (const studentId of data.students) {
    const student = rosterById.get(studentId);
    if (!student || (data.section && student.section !== data.section)) {
      skipped.push({ student: studentId, reason: 'Not enrolled in this grade, section, and academic year' });
      continue;
    }

    const identity = {
      school: actor.school,
      academicYear: year.id,
      student: studentId,
      resultKey: resultKey(data),
      ...(data.examId ? { exam: data.examId } : {}),
      resultMode: data.resultMode,
      includePrevious: data.includePrevious,
    };
    const existingReport = await CasReport.findOne(withReportTerm({
      school: actor.school,
      academicYear: year.id,
      student: studentId,
    }, data.examTerm, data.examId, data.resultMode, data.includePrevious, data.themeAssignmentIds)).lean();
    if (existingReport?.status === 'PUBLISHED') {
      skipped.push({
        student: studentId,
        name: student.name,
        reason: 'Already published — a published report cannot be regenerated',
      });
      continue;
    }

    const result = await buildResult(actor, {
      academicYear: year.id,
      grade: data.grade,
      student: studentId,
      studentProfile: student,
      examId: data.examId,
      resultMode: data.resultMode,
      includePrevious: data.includePrevious,
      examIds,
      themeAssignments,
      themeAssignmentIds: data.themeAssignmentIds,
    });

    if (!hasResult(result)) {
      skipped.push({
        student: studentId,
        name: student.name,
        reason: 'Nothing assessed yet',
      });
      continue;
    }

    const snapshot = buildSnapshot({
      actor,
      school,
      year,
      grade: data.grade,
      student: {
        ...student,
        section: sections.includes(student.section) ? student.section : '',
      },
      result,
      format: data.format, record: recordByStudent.get(studentId), issueDate: presentation.issueDate,
      examTerm: data.examTerm,
      examTitle: presentation.examTitle,
      examId: data.examId,
      resultMode: data.resultMode,
      includePrevious: data.includePrevious,
      selectedThemes,
    });

    const saved = await CasReport.findOneAndUpdate(
      existingReport
        ? {
            _id: existingReport._id,
            school: actor.school,
            status: 'DRAFT',
            ...revisionFilter(existingReport),
          }
        : {
            ...identity,
            status: 'DRAFT',
            assessmentRevision: { $exists: false },
          },
      {
        $set: {
          snapshot,
          format: data.format,
          examTerm: data.examTerm,
          exam: data.examId || null,
          resultKey: resultKey(data),
          resultMode: data.resultMode,
          includePrevious: data.includePrevious,
          themeAssignments: themeAssignments?.map((row) => row._id) || [],
          generatedBy: actor.id,
          generatedAt: new Date(),
          status: 'DRAFT',
          generatedAssessmentRevision: existingReport?.assessmentRevision ?? 0,
        },
        $setOnInsert: {
          grade: data.grade,
        },
      },
      { returnDocument: 'after', upsert: !existingReport },
    ).lean();
    assert(saved, 'Assessment results changed while generating the report. Generate it again.', 409);

    created.push(serializeReport(saved));
  }

  return { created, skipped };
}

export async function loadReports(actor, {
  academicYear,
  grade,
  status,
  section,
  exam,
  format,
  search,
  student,
} = {}) {
  requireSchoolAdmin(actor);
  await connectDB();
  const query = {
    school: actor.school,
    ...(academicYear ? { academicYear } : {}),
    ...(grade ? { grade } : {}),
    // One student's cards (Published Results → Student).
    ...(/^[a-f\d]{24}$/i.test(String(student || '')) ? { student } : {}),
    ...(status ? { status } : {}),
    ...(section ? { 'snapshot.student.section': section } : {}),
    // WHOLE_YEAR = cards that belong to no exam (the whole-year final result).
    ...(exam ? { exam: exam === WHOLE_YEAR_EXAM ? null : exam } : {}),
    ...(format ? { format } : {}),
  };
  const trimmedSearch = String(search || '').trim();
  if (trimmedSearch) {
    const escaped = trimmedSearch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = [
      { 'snapshot.student.name': { $regex: escaped, $options: 'i' } },
      { 'snapshot.student.rollNumber': { $regex: escaped, $options: 'i' } },
      { 'snapshot.examTitle': { $regex: escaped, $options: 'i' } },
    ];
  }
  const rows = await CasReport.find(query).sort({ publishedAt: -1, generatedAt: -1 }).limit(500).lean();
  return withBranding(actor.school, rows.map(serializeReport));
}

/**
 * Sections to filter published results by: the grade's live sections, plus
 * any section a published card was issued under. Deleting a section takes it
 * off every working screen, but its published results must stay findable.
 */
export async function loadPublishedSections(actor, { academicYear, grade }) {
  requireSchoolAdmin(actor);
  await connectDB();
  const year = await loadAcademicYear(actor, academicYear);
  const [school, issued] = await Promise.all([
    loadSchool(actor),
    CasReport.distinct('snapshot.student.section', {
      school: actor.school,
      academicYear: year.id,
      grade,
      status: 'PUBLISHED',
    }),
  ]);
  const live = sectionsForGrade(school.gradeSections, grade);
  return [...new Set([...live, ...issued.map((value) => String(value || '').trim()).filter(Boolean)])]
    .sort((left, right) => left.localeCompare(right));
}

export async function loadReport(actor, id) {
  requireSchoolAdmin(actor);
  await connectDB();
  const row = await CasReport.findOne({ _id: id, school: actor.school }).lean();
  assert(row, 'Report unavailable', 404);
  const [report] = await withBranding(actor.school, [serializeReport(row)]);
  return report;
}

/**
 * What one publishing run is about: the exam and its themes, who is in the
 * grade and what they are marked on. No mark is read here.
 */
async function loadPublishScope(actor, data) {
  const year = await loadAcademicYear(actor, data.academicYear);
  const exam = data.examId
    ? await CasExam.findOne({ _id: data.examId, school: actor.school, academicYear: year.id, status: { $in: ['ACTIVE', 'ARCHIVED'] }, mergedInto: { $exists: false } }).lean()
    : null;
  assert(!data.examId || exam, 'Exam unavailable for this academic year', 404);
  const [themeAssignments, examIds] = await Promise.all([
    resolveThemeAssignments(actor, { academicYear: year.id, grade: data.grade, themeAssignmentIds: data.themeAssignmentIds }),
    resolveExamIds(actor, { ...data, academicYear: year.id }),
  ]);
  const [roster, curriculum] = await Promise.all([
    loadStudents(actor, { grade: data.grade, yearStart: year.yearStart }),
    loadGradeCurriculum(actor, data.grade, {
      academicYear: year.id, examId: data.examId, examIds, resultMode: data.resultMode, themeAssignments,
    }),
  ]);
  return { data, year, exam, themeAssignments, examIds, roster, curriculum };
}

/** This run's cards, prepared or published, for some students. */
const cardsInScope = (actor, { data, year }, students) => withReportTerm({
  school: actor.school, academicYear: year.id, student: { $in: students },
}, data.examTerm, data.examId, data.resultMode, data.includePrevious, data.themeAssignmentIds);

/**
 * How ready a WHOLE grade is: every student still unpublished with their
 * result, every subject a student has not been fully assessed in, and every
 * subject whose credit hours the school has yet to fill in. A subject counts
 * only if this result has outcomes for it; one marked "Didn't attempt" is
 * done. A student who takes none of the exam's subjects has no card.
 * `started` tells whether any of them has a mark at all.
 *
 * With a `session` it reads inside a transaction, so its reads take turns.
 */
async function gradePublishPlan(actor, scope, session = null) {
  const { data, year, themeAssignments, examIds, roster, curriculum } = scope;
  const published = await CasReport.find({ ...cardsInScope(actor, scope, roster.map((student) => student.id)), status: 'PUBLISHED' })
    .select('student').session(session).lean();
  const publishedIds = new Set(published.map((row) => String(row.student)));
  const waiting = roster.filter((student) => !publishedIds.has(student.id));
  const ids = waiting.map((student) => student.id);
  const assessments = ids.length ? await CasAssessment.find({
    school: actor.school,
    academicYear: year.id,
    grade: data.grade,
    student: { $in: ids },
    ...(themeAssignments
      ? selectedThemeAssessmentFilter(themeAssignments, curriculum)
      : resultAssessmentFilter(data, examIds)),
  }).select('student outcome attempts.attemptNumber attempts.level').session(session).lean() : [];
  const notAttempted = await notAttemptedByStudent({
    school: actor.school, academicYear: year.id, exam: data.examId, grade: data.grade, students: ids,
  }, session);

  const assessmentsByStudent = new Map();
  for (const row of assessments) {
    const key = String(row.student);
    if (!assessmentsByStudent.has(key)) assessmentsByStudent.set(key, []);
    assessmentsByStudent.get(key).push(row);
  }
  const pending = [];
  const missing = [];
  const inResult = new Map();
  let started = false;
  for (const student of waiting) {
    const result = computeResult(
      curriculumFor(curriculum, student),
      attemptsByOutcomeOf(assessmentsByStudent.get(student.id) || []),
      data.resultMode,
      notAttempted.get(student.id),
    );
    const subjects = result.subjects.filter((subject) => subject.outcomeCount > 0);
    if (!subjects.length) continue;
    pending.push({ student, result });
    started ||= hasResult(result);
    for (const subject of subjects) {
      inResult.set(subject.subjectId, subject);
      if (!subject.fullyAssessed && !subject.notAttempted) {
        missing.push({
          student: student.id,
          name: student.name,
          rollNumber: student.rollNumber || '',
          section: student.section || '',
          subject: subject.subjectId,
          subjectEn: subject.titleEn,
          subjectNe: subject.titleNe || '',
          assessed: subject.assessedCount,
          outcomes: subject.outcomeCount,
        });
      }
    }
  }
  return {
    total: publishedIds.size + pending.length,
    alreadyPublished: publishedIds.size,
    pending,
    started,
    missing,
    needsCreditHours: subjectsNeedingCreditHours([...inResult.values()], data.grade)
      .map((subject) => ({ id: subject.subjectId, titleEn: subject.titleEn, titleNe: subject.titleNe })),
  };
}

const countOf = (count, one, many) => `${count} ${count === 1 ? one : many}`;
const studentsIn = (rows) => countOf(new Set(rows.map((row) => row.student)).size, 'student', 'students');

/** Stops a grade that is not ready, with what the school has to do about it. */
function assertPublishable({ data, exam }, presentation, plan) {
  assert(plan.total, `No students are enrolled in ${data.grade} for this academic year.`, 409);
  assert(plan.pending.length, 'Every student in this grade is already published.', 409);
  assert(!plan.needsCreditHours.length, creditHoursMessage(plan.needsCreditHours), 409);
  const blank = plan.missing.filter((row) => row.assessed === 0);
  assert(
    !blank.length,
    `${countOf(blank.length, 'subject mark is', 'subject marks are')} missing for ${studentsIn(blank)}. Enter them, or choose "Didn't attempt", before publishing.`,
    409,
  );
  assert(
    !plan.missing.length || data.publishAnyway,
    `${countOf(plan.missing.length, 'subject is', 'subjects are')} only partly marked for ${studentsIn(plan.missing)}. Enter the rest, or confirm to publish with the marks entered.`,
    409,
  );
  assertIssueDate(presentation, exam);
}

/**
 * Publish a result for the WHOLE grade — every section, every student not yet
 * published — never a chosen few.
 *
 * Every student needs marks, or "Didn't attempt", in every subject of the
 * result first, and every counted subject needs its credit hours. With
 * `checkOnly` it only reports the plan and what is missing. A subject that is
 * only partly marked goes out with the marks entered once the school accepts
 * that (`publishAnyway`); one without any mark never does.
 *
 * All the cards go out together or none do, and a mark saved at that moment
 * waits and is then refused (casMarksGate). A DRAFT card never goes out: the
 * cards are always made from the marks as they stand.
 */
export async function publishGradeResults(actor, input) {
  requireSchoolAdmin(actor);
  const data = gradePublishInput.parse(input);
  assert(usesResultSheet(data.grade), RESULT_SHEET_UNAVAILABLE, 409);
  await connectDB();
  const scope = await loadPublishScope(actor, data);
  const { year, exam, themeAssignments, examIds, roster, curriculum } = scope;
  const presentation = await examReportPresentation(actor, year, exam, data.examTitle);
  if (data.checkOnly) {
    const plan = await gradePublishPlan(actor, scope);
    return {
      examName: exam?.name || '',
      issueDate: presentation.issueDate || '',
      total: plan.total,
      alreadyPublished: plan.alreadyPublished,
      toPublish: plan.pending.length,
      missing: plan.missing,
      missingStudents: new Set(plan.missing.map((row) => row.student)).size,
      needsCreditHours: plan.needsCreditHours,
    };
  }

  await ensureCasIndexes();
  const [school, records] = await Promise.all([
    loadSchool(actor),
    loadResultRecords(actor, year.id, data.grade, roster.map((student) => student.id), data),
  ]);
  const sections = sectionsForGrade(school.gradeSections, data.grade);
  const selectedThemes = themeAssignments ? selectedThemeScope(themeAssignments, curriculum) : [];
  const alertKey = data.examId || WHOLE_YEAR_EXAM;

  const { cards, alerted } = await mongoose.connection.transaction(async (session) => {
    await holdMarks(themeAssignments
      ? { _id: { $in: themeAssignments.map((row) => row._id) } }
      : { school: actor.school, academicYear: year.id, grade: data.grade, ...(examIds.length ? { exam: { $in: examIds } } : {}) }, session);
    const plan = await gradePublishPlan(actor, scope, session);
    assertPublishable(scope, presentation, plan);

    const students = plan.pending.map(({ student }) => student.id);
    const before = await cardsAlertedBefore({ exam: alertKey, students }, session);
    await CasReport.deleteMany({ ...cardsInScope(actor, scope, students), status: 'DRAFT' }, { session });
    const now = new Date();
    const saved = await CasReport.insertMany(plan.pending.map(({ student, result }) => ({
      ...(before.has(student.id) ? { _id: before.get(student.id).card } : {}),
      school: actor.school,
      academicYear: year.id,
      grade: data.grade,
      student: student.id,
      exam: data.examId || null,
      examTerm: data.examTerm,
      resultKey: resultKey(data),
      resultMode: data.resultMode,
      includePrevious: data.includePrevious,
      themeAssignments: themeAssignments?.map((row) => row._id) || [],
      format: data.format,
      snapshot: buildSnapshot({
        actor, school, year, grade: data.grade,
        student: { ...student, section: sections.includes(student.section) ? student.section : '' },
        result, format: data.format, record: records.get(student.id), issueDate: presentation.issueDate,
        examTerm: data.examTerm, examTitle: presentation.examTitle, examId: data.examId,
        resultMode: data.resultMode, includePrevious: data.includePrevious, selectedThemes,
      }),
      status: 'PUBLISHED',
      generatedBy: actor.id,
      generatedAt: now,
      publishedBy: actor.id,
      publishedAt: now,
    })), { session });
    return { cards: saved, alerted: before };
  });

  await announceResults({ cards, alerted });
  return { published: cards.length };
}

/**
 * Unpublish a whole exam for a grade: every section, every student, at once.
 *
 * Unpublishing DELETES the report cards (published and any stray drafts); the
 * results are still in the assessments, and publishing the exam again builds
 * fresh cards. Students' assessments unlock because no published card exists
 * any more. The alerts that opened those cards leave every bell, but remember
 * what the card said, so publishing the same result again rings nobody
 * (resultAlerts).
 */
export async function unpublishExamResults(actor, input) {
  requireSchoolAdmin(actor);
  const data = examUnpublishInput.parse(input);
  await connectDB();
  const year = await loadAcademicYear(actor, data.academicYear);
  const wholeYear = data.exam === WHOLE_YEAR_EXAM;
  if (!wholeYear) {
    const exam = await CasExam.exists({ _id: data.exam, school: actor.school, academicYear: year.id });
    assert(exam, 'Exam unavailable for this academic year', 404);
  }
  const filter = {
    school: actor.school,
    academicYear: year.id,
    grade: data.grade,
    exam: wholeYear ? null : data.exam,
  };
  return mongoose.connection.transaction(async (session) => {
    const cards = await CasReport.find(filter).select('snapshot').session(session).lean();
    if (!cards.length) return { unpublished: 0 };
    await putAwayAlerts(cards, data.exam, session);
    await CasReport.deleteMany({ _id: { $in: cards.map((card) => card._id) }, school: actor.school }, { session });
    return { unpublished: cards.length };
  });
}

/**
 * Manage Exams publishing.
 *
 * Publishing from Manage Exams uses exactly the scope Student Result opens
 * with — one exam, all of that exam's themes for the grade, the standard card
 * — and runs through publishGradeResults, so both screens produce the same
 * card. Unpublishing is the existing whole-exam delete.
 */
async function examPublishScope(actor, year, grade, examOrId) {
  const exam = examOrId._id ? examOrId : await CasExam.findOne({
    _id: examOrId, school: actor.school, academicYear: year.id, status: 'ACTIVE', mergedInto: { $exists: false },
  }).lean();
  assert(exam, 'Exam unavailable for this academic year', 404);
  const themeAssignmentIds = (await CasThemeExam.find({
    school: actor.school, academicYear: year.id, grade, exam: exam._id,
  }).select('_id').lean()).map((row) => String(row._id));
  return {
    exam,
    scope: {
      academicYear: String(year.id),
      grade,
      format: 'CLASSIC',
      examTerm: DEFAULT_CAS_EXAM_TERM,
      examId: String(exam._id),
      resultMode: 'EXAM',
      includePrevious: false,
      ...(themeAssignmentIds.length ? { themeAssignmentIds } : {}),
    },
  };
}

/** The issue date as printed, or '' while the exam has none that can be read. */
const issueDateOf = (exam) => parseBsNumeric(exam.issueDate)?.bs || '';

/** Where one grade stands with an exam: its line, the plan behind it, and how many students it has. */
async function gradeStanding(actor, year, exam, grade, teachers, cards = 0) {
  const { scope } = await examPublishScope(actor, year, grade, exam);
  const loaded = scope.themeAssignmentIds ? await loadPublishScope(actor, gradePublishInput.parse(scope)) : null;
  const plan = loaded
    ? await gradePublishPlan(actor, loaded)
    : { alreadyPublished: 0, pending: [], missing: [], needsCreditHours: [], started: false };
  const roster = loaded ? loaded.roster : await loadStudents(actor, { grade, yearStart: year.yearStart });
  const line = gradeLine({
    grade,
    exam: String(exam._id),
    // Counted from the cards themselves: a student who has since left keeps theirs.
    published: Math.max(plan.alreadyPublished, cards),
    pending: plan.pending.length,
    started: plan.started,
    missing: plan.missing,
    needsCreditHours: plan.needsCreditHours,
    teachers,
    partly: true,
  });
  return { line, plan, students: roster.length };
}

/** One grade's check before its results go out: its line, and every missing mark. */
async function gradePublishCheck(actor, year, grade, examId) {
  const { exam } = await examPublishScope(actor, year, grade, examId);
  const teachers = await examTeachersBySubject(actor, { academicYear: year.id, exam: exam._id });
  const { line, plan } = await gradeStanding(actor, year, exam, grade, teachers);
  return {
    ...line,
    name: exam.name,
    hasThemes: line.state !== 'EMPTY',
    issueDate: issueDateOf(exam),
    alreadyPublished: line.published,
    missing: plan.missing,
  };
}

/**
 * Every grade of one exam, for the Publish results page: the exam given, else
 * the year's current one, else its newest. The exam decides the academic year.
 * A grade with no student in it is left out.
 */
async function examPublishOverview(actor, data) {
  const open = { school: actor.school, status: 'ACTIVE', mergedInto: { $exists: false } };
  const asked = data.exam ? await CasExam.findOne({ ...open, _id: data.exam }).lean() : null;
  assert(!data.exam || asked, 'Exam unavailable', 404);
  const year = await loadAcademicYear(actor, String(asked?.academicYear || data.academicYear));
  const exams = await CasExam.find({ ...open, academicYear: year.id }).sort({ createdAt: 1, _id: 1 }).lean();
  const exam = asked || exams.find((row) => row.isCurrent) || exams.at(-1);
  if (!exam) return { exam: null, exams: [], grades: [] };

  const [school, teachers, cards] = await Promise.all([
    loadSchool(actor),
    examTeachersBySubject(actor, { academicYear: year.id, exam: exam._id }),
    CasReport.find({ school: actor.school, academicYear: year.id, exam: exam._id, status: 'PUBLISHED' }).select('grade').lean(),
  ]);
  const cardsOf = (grade) => cards.filter((card) => card.grade === grade).length;
  const grades = await Promise.all(school.grades.filter(usesResultSheet)
    .map((grade) => gradeStanding(actor, year, exam, grade, teachers, cardsOf(grade))));
  return {
    exam: { id: String(exam._id), name: exam.name, issueDate: issueDateOf(exam), academicYear: String(year.id) },
    exams: exams.map((row) => ({ id: String(row._id), name: row.name })),
    grades: grades.filter(({ students, line }) => students || line.published).map(({ line }) => line),
  };
}

/** Publishing status: every grade of an exam, one grade's check, or a grade's exams (examPublishingQuery). */
export async function loadExamPublishing(actor, input) {
  requireSchoolAdmin(actor);
  const data = examPublishingQuery.parse(input);
  await connectDB();
  if (!data.grade) return examPublishOverview(actor, data);
  const year = await loadAcademicYear(actor, data.academicYear);
  if (data.exam) return gradePublishCheck(actor, year, data.grade, data.exam);
  const [roster, published] = await Promise.all([
    loadStudents(actor, { grade: data.grade, yearStart: year.yearStart }),
    CasReport.find({
      school: actor.school, academicYear: year.id, grade: data.grade,
      status: 'PUBLISHED', exam: { $ne: null },
    }).select('exam student').lean(),
  ]);
  const studentsByExam = new Map();
  for (const report of published) {
    const key = String(report.exam);
    if (!studentsByExam.has(key)) studentsByExam.set(key, new Set());
    studentsByExam.get(key).add(String(report.student));
  }
  return {
    students: roster.length,
    exams: [...studentsByExam].map(([exam, students]) => ({ exam, published: students.size })),
  };
}

/** Publish or unpublish one exam for the whole grade. */
export async function changeExamPublishing(actor, input) {
  requireSchoolAdmin(actor);
  const data = examPublishingAction.parse(input);
  if (data.action === 'unpublish') {
    return unpublishExamResults(actor, { academicYear: data.academicYear, grade: data.grade, exam: data.exam });
  }
  assert(usesResultSheet(data.grade), RESULT_SHEET_UNAVAILABLE, 409);
  await connectDB();
  const year = await loadAcademicYear(actor, data.academicYear);
  const { exam, scope } = await examPublishScope(actor, year, data.grade, data.exam);
  assert(scope.themeAssignmentIds, `Add themes to ${exam.name} for ${data.grade} before publishing.`, 409);
  return publishGradeResults(actor, { ...scope, publishAnyway: data.publishAnyway });
}

function revisionFilter(report) {
  return report.assessmentRevision == null
    ? { assessmentRevision: { $exists: false } }
    : { assessmentRevision: report.assessmentRevision };
}
