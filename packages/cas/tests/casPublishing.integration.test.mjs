import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { register } from 'node:module';
import mongoose from 'mongoose';
import { startLocalMongo } from '../../../scripts/shared/local-mongo.mjs';
import { whilePublishing } from './helpers/while-publishing.mjs';

// Publishing, announcing and correcting CAS results on an isolated MongoDB.
// Opt in with CAS_TEST_MONGOD pointing at a local mongod executable.
// No .env file is loaded and no caller-provided MongoDB URI is used.
describe('publishing CAS results on an isolated MongoDB replica set', {
  skip: process.env.CAS_TEST_MONGOD ? false : 'Set CAS_TEST_MONGOD to run database integration tests',
}, () => {
  let mongo;
  let sheets;
  let reports;
  let corrections;
  const models = {};
  const originalUri = process.env.MONGODB_URI;
  const id = () => new mongoose.Types.ObjectId();

  before(async () => {
    mongo = await startLocalMongo(process.env.CAS_TEST_MONGOD);
    process.env.MONGODB_URI = mongo.uri;
    register('./helpers/service-loader.mjs', import.meta.url);
    sheets = await import('../lib/assessment/casSheetService.js');
    reports = await import('../lib/report/casReportService.js');
    corrections = await import('../lib/report/casCorrectionService.js');
    await Promise.all(Object.entries({
      Student: 'Student', AcademicYear: 'AcademicYear', SchoolConfig: 'SchoolConfig', UserNotification: 'UserNotification',
      Subject: 'cas/CasSubject', Outcome: 'cas/CasLearningOutcome', Assessment: 'cas/CasAssessment', Report: 'cas/CasReport',
      Exam: 'cas/CasExam', ThemeExam: 'cas/CasThemeExam', TeacherAssignment: 'cas/CasExamTeacherAssignment',
      NotAttempted: 'cas/CasNotAttempted', Correction: 'cas/ResultCorrection',
    }).map(async ([name, path]) => { models[name] = (await import(`@pravyo/db/models/${path}`)).default; }));
    const { default: connectDB } = await import('@pravyo/db');
    await connectDB();
  });

  after(async () => {
    await mongoose.disconnect();
    await mongo?.stop();
    if (originalUri === undefined) delete process.env.MONGODB_URI;
    else process.env.MONGODB_URI = originalUri;
  });

  const rows = (name) => mongoose.connection.db.collection(name);

  /** A school with one exam in Grades 2 and 3: two subjects of two outcomes, two students each, one parent per student. */
  async function openSchool() {
    const school = id();
    const actor = { id: String(school), school: String(school), role: 'SCHOOL_ADMIN', name: 'Test school' };
    await rows('users').insertOne({ _id: school, role: 'SCHOOL_ADMIN', schoolName: 'Test school' });
    await models.SchoolConfig.create({ school, gradesCustomized: true, grades: ['Grade 2', 'Grade 3', 'Grade 8'] });
    const year = await models.AcademicYear.create({ school, year: '2025-26', yearStart: 2025 });
    const exam = await models.Exam.create({ school, academicYear: year._id, name: 'First Terminal Exam', issueDate: '2082/06/28' });
    const subjects = {};
    const students = {};
    for (const grade of ['Grade 2', 'Grade 3']) {
      for (const [code, titleEn, creditHours] of [['NEP', 'Nepali', 5], ['ENG', 'English', 4]]) {
        const subject = await models.Subject.create({ school, grade, code, titleEn, creditHours });
        const outcomes = await models.Outcome.create([1, 2].map((sequence) => ({
          school, grade, subject: subject._id, subjectCode: code, code: `${code}${sequence}`,
          themeKey: `${code}-1`, themeEn: `${titleEn} theme`, titleEn: `${titleEn} ${sequence}`, sequence,
        })));
        await models.ThemeExam.create({ school, academicYear: year._id, exam: exam._id, grade, subject: subject._id, themeKey: `${code}-1` });
        subjects[`${grade} ${code}`] = { id: String(subject._id), outcomes: outcomes.map((row) => String(row._id)) };
      }
      students[grade] = [id(), id()].map(String);
      for (const [index, student] of students[grade].entries()) {
        const parent = id();
        await rows('students').insertOne({
          _id: new mongoose.Types.ObjectId(student), school, name: `${grade} student ${index + 1}`, status: 'ACTIVE',
          enrollments: [{ school, grade, academicYearStart: 2025, rollNumber: String(index + 1) }],
        });
        await rows('parents').insertOne({ _id: parent, name: `Parent of ${student}`, status: 'ACTIVE', accessState: 'ACTIVATED' });
        await rows('parentstudentlinks').insertOne({ parent, student: new mongoose.Types.ObjectId(student), school, status: 'ACTIVE', canViewPortfolio: true });
      }
    }
    const f = { actor, year, exam, subjects, students, scope: { academicYear: String(year._id), exam: String(exam._id) } };
    /** Save both outcomes of a subject; a second save corrects the first. */
    f.mark = async (grade, student, code, levels) => {
      const page = { ...f.scope, grade, subject: subjects[`${grade} ${code}`].id, themeKey: `${code}-1`, student };
      const current = await sheets.loadStudentSheet(actor, page);
      return sheets.saveSheet(actor, {
        ...page,
        rows: current.rows.map((row, index) => ({
          outcome: row.outcome, revision: row.revision, regularLevel: levels[index], regularDate: levels[index] === null ? '' : '2025-05-10',
          remedialLevel: null, remedialDate: '', remarks: '',
        })),
      });
    };
    f.fill = async (grade, levels = [4, 3]) => {
      for (const student of students[grade]) for (const code of ['NEP', 'ENG']) await f.mark(grade, student, code, levels);
    };
    f.publish = (grade, options = {}) => reports.changeExamPublishing(actor, { ...f.scope, grade, action: 'publish', ...options });
    f.unpublish = (grade) => reports.changeExamPublishing(actor, { ...f.scope, grade, action: 'unpublish' });
    f.cards = (grade) => models.Report.find({ school, grade, status: 'PUBLISHED' }).sort({ 'snapshot.student.rollNumber': 1 }).lean();
    f.open = (card, by = actor) => corrections.loadCasCorrection(by, { report: String(card._id) });
    /** Correct subjects of one card: `{ ENG: [4, 4] }`, or null for "Didn't attempt". */
    f.correct = async (card, marks, { reason = 'Mark typed wrongly', by = actor, seen } = {}) => {
      const opened = await f.open(card);
      return corrections.correctCasCard(by, {
        report: String(card._id), reason, corrections: seen ?? opened.corrections.length,
        subjects: Object.entries(marks).map(([code, levels]) => {
          const subject = opened.subjects.find((row) => row.code === code);
          if (!levels) return { subject: subject.id, notAttempted: true };
          return {
            subject: subject.id,
            pages: subject.pages.map((page) => ({
              themeKey: page.themeKey,
              rows: page.rows.map((row, index) => ({
                outcome: row.outcome, revision: row.revision, regularLevel: levels[index], regularDate: levels[index] === null ? '' : '2025-05-20',
                remedialLevel: null, remedialDate: '',
              })),
            })),
          };
        }),
      });
    };
    f.overview = (query = f.scope) => reports.loadExamPublishing(actor, query);
    f.teacher = async (name, { grade, code, status = 'ACTIVE' }) => {
      const teacher = id();
      await rows('teachers').insertOne({ _id: teacher, name, status: 'ACTIVE' });
      await rows('teachermemberships').insertOne({ teacher, school, status });
      await models.TeacherAssignment.create({
        school, academicYear: year._id, exam: exam._id, grade, subject: subjects[`${grade} ${code}`].id, teacher, assignedBy: school,
      });
      return String(teacher);
    };
    f.alerts = (student, targetRole = 'PARENT') => models.UserNotification
      .find({ targetRole, recipientStudent: student, category: 'RESULT', isDeleted: { $ne: true } }).sort({ publishedAt: 1, _id: 1 }).lean();
    return f;
  }

  const lineOf = (card, code) => card.snapshot.subjects.find((subject) => subject.subjectCode === code);

  it('puts every card of a grade out together, and refuses a mark saved at that moment', async () => {
    const f = await openSchool();
    await f.fill('Grade 3', [2, 2]);
    const late = whilePublishing(models.Report.collection, () => f.mark('Grade 3', f.students['Grade 3'][1], 'NEP', [4, 4]));
    try {
      assert.deepEqual(await f.publish('Grade 3'), { published: 2 });
    } finally {
      late.restore();
    }
    const outcome = await late.outcome();
    assert.equal(outcome.status, 409, 'the late mark is refused, not lost');
    assert.match(outcome.message, /published/);
    const cards = await f.cards('Grade 3');
    assert.equal(cards.length, 2);
    for (const card of cards) {
      const marks = await models.Assessment.find({ student: card.student, subjectCode: 'NEP' }).lean();
      assert.equal(lineOf(card, 'NEP').obtained, marks.reduce((sum, row) => sum + row.acceptedLevel, 0), 'a card always equals the marks');
    }
  });

  it('shows where every grade stands with the exam, and who still has marks to enter', async () => {
    const f = await openSchool();
    // Grade 4 has no students and Grade 8 no CAS: neither is on the page.
    await models.SchoolConfig.updateOne({ school: f.actor.school }, { $set: { grades: ['Grade 2', 'Grade 3', 'Grade 4', 'Grade 8'] } });
    const states = async () => Object.fromEntries((await f.overview()).grades.map((row) => [row.grade, row.state]));
    assert.deepEqual(await states(), { 'Grade 2': 'NOT_STARTED', 'Grade 3': 'NOT_STARTED' });

    const maya = await f.teacher('Maya Rai', { grade: 'Grade 3', code: 'NEP' });
    await f.teacher('Left Teacher', { grade: 'Grade 3', code: 'NEP', status: 'LEFT' });
    const [first, second] = f.students['Grade 3'];
    await f.fill('Grade 2');
    await f.mark('Grade 3', first, 'NEP', [4, 3]);
    for (const student of [first, second]) await f.mark('Grade 3', student, 'ENG', [4, 3]);
    const overview = await f.overview();
    assert.deepEqual(overview.exam, { id: f.scope.exam, name: 'First Terminal Exam', issueDate: '2082/06/28', academicYear: f.scope.academicYear });
    assert.deepEqual(overview.exams, [{ id: f.scope.exam, name: 'First Terminal Exam' }]);
    const [ready, missing] = overview.grades;
    assert.deepEqual([ready.state, ready.toPublish, ready.exam], ['READY', 2, f.scope.exam]);
    assert.deepEqual([missing.state, missing.missingMarks], ['MISSING', 1]);
    assert.deepEqual(missing.subjects, [{
      id: f.subjects['Grade 3 NEP'].id, titleEn: 'Nepali', titleNe: '', missing: 1, students: ['Grade 3 student 2'], teachers: [{ id: maya, name: 'Maya Rai' }],
    }]);

    // Partly marked may still go out, once the school accepts it.
    await f.mark('Grade 3', second, 'NEP', [4, null]);
    assert.equal((await states())['Grade 3'], 'PARTLY');
    await models.Subject.updateOne({ _id: f.subjects['Grade 2 ENG'].id }, { $set: { creditHours: null } });
    assert.equal((await states())['Grade 2'], 'CREDIT_HOURS');
    await models.Subject.updateOne({ _id: f.subjects['Grade 2 ENG'].id }, { $set: { creditHours: 4 } });

    // Out: a student who joins later, without marks, doesn't reopen the grade.
    await f.publish('Grade 2');
    await rows('students').insertOne({
      _id: id(), school: new mongoose.Types.ObjectId(f.actor.school), name: 'Joined later', status: 'ACTIVE',
      enrollments: [{ school: new mongoose.Types.ObjectId(f.actor.school), grade: 'Grade 2', academicYearStart: 2025, rollNumber: '3' }],
    });
    const [published] = (await f.overview()).grades;
    assert.deepEqual([published.state, published.published, published.total], ['PUBLISHED', 2, 3]);

    // A grade with none of its themes in the exam has nothing to publish.
    await models.ThemeExam.deleteMany({ school: f.actor.school, grade: 'Grade 3' });
    await models.Assessment.deleteMany({ school: f.actor.school, grade: 'Grade 3' });
    assert.equal((await states())['Grade 3'], 'EMPTY');
  });

  it('opens on the current exam, and finds an exam in another year by itself', async () => {
    const f = await openSchool();
    const second = await models.Exam.create({ school: f.actor.school, academicYear: f.year._id, name: 'Second Terminal Exam' });
    const { academicYear } = f.scope;
    assert.equal((await f.overview({ academicYear })).exam.name, 'Second Terminal Exam', 'the newest while none is marked current');
    await models.Exam.updateOne({ _id: f.exam._id }, { $set: { isCurrent: true } });
    const opened = await f.overview({ academicYear });
    assert.equal(opened.exam.name, 'First Terminal Exam');
    assert.deepEqual(opened.exams.map((row) => row.name), ['First Terminal Exam', 'Second Terminal Exam']);

    const older = await models.AcademicYear.create({ school: f.actor.school, year: '2024-25', yearStart: 2024 });
    assert.equal((await f.overview({ academicYear: String(older._id), exam: String(second._id) })).exam.academicYear, academicYear);
    assert.deepEqual(await f.overview({ academicYear: String(older._id) }), { exam: null, exams: [], grades: [] });
  });

  it('gives one grade’s check the same state, with every missing mark', async () => {
    const f = await openSchool();
    const maya = await f.teacher('Maya Rai', { grade: 'Grade 3', code: 'ENG' });
    for (const student of f.students['Grade 3']) await f.mark('Grade 3', student, 'NEP', [4, 3]);
    const check = await f.overview({ ...f.scope, grade: 'Grade 3' });
    assert.deepEqual([check.state, check.missingMarks, check.issueDate], ['MISSING', 2, '2082/06/28']);
    assert.deepEqual(check.missing.map((row) => [row.name, row.subjectEn, row.assessed]), [['Grade 3 student 1', 'English', 0], ['Grade 3 student 2', 'English', 0]]);
    assert.deepEqual(check.subjects.map((row) => row.teachers), [[{ id: maya, name: 'Maya Rai' }]]);
  });

  it('alerts each family once, and stays silent when the same result is published again', async () => {
    const f = await openSchool();
    await f.fill('Grade 3');
    await f.publish('Grade 3');
    const [first, second] = f.students['Grade 3'];
    const before = await f.cards('Grade 3');
    const alerts = await f.alerts(first);
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].title, 'Student result published');
    assert.match(alerts[0].message, /Grade 3 student 1's Grade 3 First Terminal Exam/);
    assert.equal(alerts[0].actionUrl, `/parent/learning/cas/${before[0]._id}`);
    const [own] = await f.alerts(first, 'STUDENT');
    assert.equal(own.href, `/student/learning/cas/${before[0]._id}`);

    // Taken down: the alert goes too, because its card is gone.
    await f.unpublish('Grade 3');
    assert.equal((await f.cards('Grade 3')).length, 0);
    assert.equal((await f.alerts(first)).length, 0);

    // The same result again: the same alert and the same address, no new ring.
    await f.publish('Grade 3');
    const again = await f.cards('Grade 3');
    assert.deepEqual(again.map((card) => String(card._id)), before.map((card) => String(card._id)), 'an alert already on a phone still opens the card');
    assert.deepEqual((await f.alerts(first)).map((row) => String(row._id)), [String(alerts[0]._id)]);
    assert.equal((await f.alerts(first, 'STUDENT')).length, 1);

    // One mark changed while it was down: only that family hears of it.
    await f.unpublish('Grade 3');
    await f.mark('Grade 3', first, 'ENG', [4, 4]);
    await f.publish('Grade 3');
    const changed = await f.alerts(first);
    assert.equal(changed.length, 1);
    assert.equal(changed[0].title, 'Student result corrected');
    assert.notEqual(String(changed[0]._id), String(alerts[0]._id));
    assert.equal((await f.alerts(first, 'STUDENT')).at(-1).title, 'Your result is corrected');
    assert.deepEqual((await f.alerts(second)).map((row) => row.title), ['Student result published']);
  });

  /** Grade 3 is out: the first student is NG in English, the second has every mark. */
  async function publishedWithNg() {
    const f = await openSchool();
    const [ram, sita] = f.students['Grade 3'];
    await f.mark('Grade 3', ram, 'NEP', [4, 3]);
    await sheets.setNotAttempted(f.actor, {
      ...f.scope, grade: 'Grade 3', student: ram, subjects: [f.subjects['Grade 3 ENG'].id], notAttempted: true,
    });
    for (const code of ['NEP', 'ENG']) await f.mark('Grade 3', sita, code, [4, 3]);
    await f.publish('Grade 3');
    return { f, ram, sita };
  }

  it('corrects one student’s card while the others stay out, and tells only that family', async () => {
    const { f, ram, sita } = await publishedWithNg();
    const [before, other] = await f.cards('Grade 3');
    assert.equal(before.snapshot.gpa, null, 'an NG leaves the GPA open');

    const opened = await f.open(before);
    assert.deepEqual([opened.student.name, opened.exam.name, opened.grade, opened.corrections], ['Grade 3 student 1', 'First Terminal Exam', 'Grade 3', []]);
    const english = opened.subjects.find((row) => row.code === 'ENG');
    assert.deepEqual([english.grade, english.notAttempted, english.pages.length, english.pages[0].rows.length], ['NG', true, 1, 2]);
    const listed = await reports.loadReports(f.actor, { academicYear: f.scope.academicYear, grade: 'Grade 3', status: 'PUBLISHED' });
    assert.deepEqual(listed.map((row) => row.exam), [f.scope.exam, f.scope.exam], 'the list says which cards can be corrected');

    const result = await f.correct(before, { ENG: [4, 4] }, { reason: 'Took the exam later' });
    const change = { subject: f.subjects['Grade 3 ENG'].id, titleEn: 'English', titleNe: '', from: { grade: 'NG', obtained: 0, fullMarks: 0 }, to: { grade: 'A+', obtained: 8, fullMarks: 8 } };
    assert.deepEqual(result.changes, [change]);

    const [after, same] = await f.cards('Grade 3');
    assert.deepEqual(same, other, 'nobody else’s card moves');
    assert.deepEqual([String(after._id), after.publishedAt], [String(before._id), before.publishedAt], 'the same card, still published');
    // (5 × 3.6 + 4 × 4.0) / 9
    assert.deepEqual([after.snapshot.gpa, after.snapshot.totalCreditHours, after.snapshot.total.fullyAssessed], [3.78, 9, true]);
    assert.match(after.snapshot.correctedOn, /^\d{4}\/\d{2}\/\d{2}$/);
    assert.deepEqual(lineOf(after, 'NEP'), lineOf(before, 'NEP'));
    assert.deepEqual(lineOf(after, 'ENG').notAttempted, undefined);

    // The marks behind the card say the same, so publishing again would too.
    const marks = await models.Assessment.find({ student: ram, subjectCode: 'ENG' }).lean();
    assert.deepEqual(marks.map((row) => row.acceptedLevel), [4, 4]);
    assert.equal(await models.NotAttempted.countDocuments({ student: ram, active: true }), 0);

    const [kept] = await models.Correction.find({ report: before._id }).lean();
    assert.deepEqual([kept.kind, kept.reason, kept.byName, kept.gpa], ['CAS', 'Took the exam later', 'Test school', { from: null, to: 3.78 }]);
    assert.deepEqual((await f.open(after)).corrections.map((row) => [row.reason, row.changes[0].from.grade, row.changes[0].to.grade]), [['Took the exam later', 'NG', 'A+']]);

    assert.deepEqual((await f.alerts(ram)).map((row) => row.title), ['Student result published', 'Student result corrected']);
    assert.equal((await f.alerts(ram, 'STUDENT')).at(-1).title, 'Your result is corrected');
    assert.deepEqual((await f.alerts(sita)).map((row) => row.title), ['Student result published']);
  });

  it('keeps every replaced score, also when a subject turns into NG', async () => {
    const { f, sita } = await publishedWithNg();
    const [, card] = await f.cards('Grade 3');
    await f.correct(card, { NEP: [2, 3] });
    const [first] = await models.Assessment.find({ student: sita, subjectCode: 'NEP' }).sort({ outcomeCode: 1 }).lean();
    assert.deepEqual([first.acceptedLevel, first.attempts[0].revisions.map((row) => row.level)], [2, [4]]);

    await f.correct(card, { NEP: null }, { reason: 'Another student’s paper' });
    const [, after] = await f.cards('Grade 3');
    assert.deepEqual([lineOf(after, 'NEP').grade, lineOf(after, 'NEP').notAttempted, after.snapshot.gpa], ['NG', true, null]);
    const cleared = await models.Assessment.find({ student: sita, subjectCode: 'NEP' }).sort({ outcomeCode: 1 }).lean();
    assert.deepEqual(cleared.map((row) => [row.acceptedLevel, row.attempts.length, row.removedAttempts.map((attempt) => [attempt.level, attempt.removedByName])]),
      [[null, 0, [[2, 'Test school']]], [null, 0, [[3, 'Test school']]]]);
    assert.deepEqual((await f.open(after)).corrections.map((row) => row.reason), ['Another student’s paper', 'Mark typed wrongly'], 'newest first');
    // Published all along, so the mark book stays locked.
    await assert.rejects(f.mark('Grade 3', sita, 'NEP', [4, 4]), { status: 409, message: /published/ });
  });

  it('refuses a correction without a reason, a change, every score or the school', async () => {
    const { f, sita } = await publishedWithNg();
    const [ngCard, card] = await f.cards('Grade 3');
    await assert.rejects(f.correct(card, { NEP: [4, 4] }, { reason: ' ' }), /reason/i);
    await assert.rejects(f.correct(card, { NEP: [4, 3] }), { status: 409, message: /same as the card/ });
    await assert.rejects(f.correct(card, { NEP: [4, null] }), { status: 409, message: /Nepali.*1 score/ });
    await assert.rejects(f.correct(ngCard, { ENG: [4, null] }), { status: 409, message: /English.*1 score/ });
    const teacher = { ...f.actor, id: await f.teacher('Maya Rai', { grade: 'Grade 3', code: 'NEP' }), role: 'TEACHER' };
    await assert.rejects(f.correct(card, { NEP: [4, 4] }, { by: teacher }), { status: 403 });
    await assert.rejects(f.open(card, teacher), { status: 403 });
    await assert.rejects(f.open(card, { ...f.actor, school: String(id()) }), { status: 404 });
    // Two people with the same card open: the second reads the first one's correction before adding to it.
    await f.correct(card, { ENG: [4, 4] });
    await assert.rejects(f.correct(card, { NEP: [4, 4] }, { seen: 0 }), { status: 409, message: /corrected while/ });
    assert.deepEqual((await f.cards('Grade 3')).map((row) => lineOf(row, 'NEP').obtained), [7, 7], 'nothing of a refused correction stays');
    assert.equal(await models.Correction.countDocuments({ school: f.actor.school }), 1);

    await rows('students').updateOne({ _id: new mongoose.Types.ObjectId(sita) }, { $set: { status: 'TRANSFERRED_OUT' } });
    await assert.rejects(f.open(card), { status: 409, message: /no longer at the school/ });
    await f.unpublish('Grade 3');
    await assert.rejects(f.open(card), { status: 404 });
  });

  it('changes only the marks: the card keeps the outcomes, credit hours and names it was printed with', async () => {
    const { f } = await publishedWithNg();
    const { school } = f.actor;
    const nepali = f.subjects['Grade 3 NEP'];
    // Since then the school added an outcome, took one away, and changed the subject.
    await models.Outcome.create({
      school, grade: 'Grade 3', subject: nepali.id, subjectCode: 'NEP', code: 'NEP3', themeKey: 'NEP-1', themeEn: 'Nepali theme', titleEn: 'Nepali 3', sequence: 3,
    });
    await models.Outcome.updateOne({ _id: nepali.outcomes[1] }, { $set: { status: 'ARCHIVED' } });
    await models.Subject.updateOne({ _id: nepali.id }, { $set: { creditHours: 1, titleEn: 'Nepali language' } });
    // The card is from before 2026-12-23: subjects by code only, and a letter beside the GPA.
    const [, card] = await f.cards('Grade 3');
    await models.Report.updateOne({ _id: card._id }, {
      $set: { 'snapshot.overallGrade': 'A', 'snapshot.overallRemarkEn': 'Excellent' },
      $unset: { 'snapshot.subjects.0.subjectId': 1, 'snapshot.subjects.1.subjectId': 1 },
    });

    const opened = await f.open(card);
    assert.deepEqual(opened.subjects.find((row) => row.code === 'NEP').pages[0].rows.map((row) => row.code), ['NEP1']);
    await f.correct(card, { NEP: [2] });
    const [, after] = await f.cards('Grade 3');
    const line = lineOf(after, 'NEP');
    // 2 now, and the 3 of the outcome taken away since.
    assert.deepEqual([line.titleEn, line.obtained, line.fullMarks, line.creditHours, line.grade], ['Nepali', 5, 8, 5, 'B']);
    assert.equal(after.snapshot.gpa, 3.16, '(5 × 2.8 + 4 × 3.6) / 9');
    assert.deepEqual(['overallGrade', 'overallRemarkEn'].filter((key) => key in after.snapshot), []);
  });

  it('gives no empty grade to a subject whose outcomes are all gone', async () => {
    const { f } = await publishedWithNg();
    const [card] = await f.cards('Grade 3');
    await models.Outcome.updateMany({ subject: f.subjects['Grade 3 ENG'].id }, { $set: { status: 'ARCHIVED' } });
    assert.deepEqual((await f.open(card)).subjects.find((row) => row.code === 'ENG').pages, []);
    await assert.rejects(f.correct(card, { ENG: [] }), { status: 409, message: /English still needs 1 score/ });
  });

  it('never brings back a card that is taken down at the same moment', async () => {
    const { f, ram } = await publishedWithNg();
    const [card] = await f.cards('Grade 3');
    const [, corrected] = await Promise.allSettled([f.unpublish('Grade 3'), f.correct(card, { ENG: [4, 4] })]);
    assert.equal((await f.cards('Grade 3')).length, 0);
    // Either the correction came first and its marks are kept, or it was refused whole.
    const marks = await models.Assessment.countDocuments({ student: ram, subjectCode: 'ENG', 'attempts.0': { $exists: true } });
    assert.equal(marks, corrected.status === 'fulfilled' ? 2 : 0);
    assert.equal(await models.Correction.countDocuments({ report: card._id }), corrected.status === 'fulfilled' ? 1 : 0);
  });
});
