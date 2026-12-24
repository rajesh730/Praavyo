import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { register } from 'node:module';
import mongoose from 'mongoose';
import { startLocalMongo } from '../../../scripts/shared/local-mongo.mjs';
import { whilePublishing } from './helpers/while-publishing.mjs';

// Publishing, announcing and correcting Internal Exam results on an isolated
// MongoDB. Opt in with CAS_TEST_MONGOD pointing at a local mongod executable.
// No .env file is loaded and no caller-provided MongoDB URI is used.
describe('publishing internal exam results on an isolated MongoDB replica set', {
  skip: process.env.CAS_TEST_MONGOD ? false : 'Set CAS_TEST_MONGOD to run database integration tests',
}, () => {
  let mongo;
  let service;
  let corrections;
  const models = {};
  const originalUri = process.env.MONGODB_URI;
  const id = () => new mongoose.Types.ObjectId();

  before(async () => {
    mongo = await startLocalMongo(process.env.CAS_TEST_MONGOD);
    process.env.MONGODB_URI = mongo.uri;
    register('./helpers/service-loader.mjs', import.meta.url);
    service = await import('../lib/internal-exam/internalExamService.js');
    corrections = await import('../lib/internal-exam/internalCorrection.js');
    await Promise.all(Object.entries({
      AcademicYear: 'AcademicYear', SchoolConfig: 'SchoolConfig', UserNotification: 'UserNotification',
      Subject: 'cas/CasSubject', Exam: 'cas/InternalExam', Mark: 'cas/InternalExamMark', Report: 'cas/InternalExamReport',
      Record: 'cas/InternalExamRecord', TeachingAssignment: 'TeacherTeachingAssignment', Correction: 'cas/ResultCorrection',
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

  /**
   * A school with one exam (TH 50 + INT 50) in Grades 1 and 2: Nepali and
   * Mathematics, two students each, one parent per student. Grade 8 has nobody.
   */
  async function openSchool() {
    const school = id();
    const actor = { id: String(school), school: String(school), role: 'SCHOOL_ADMIN', name: 'Test school' };
    await rows('users').insertOne({ _id: school, role: 'SCHOOL_ADMIN', schoolName: 'Test school' });
    await models.SchoolConfig.create({ school, gradesCustomized: true, grades: ['Grade 1', 'Grade 2', 'Grade 8'] });
    const year = await models.AcademicYear.create({ school, year: '2083', yearStart: 2083 });
    const subjects = {};
    const students = {};
    for (const grade of ['Grade 1', 'Grade 2']) {
      for (const [code, titleEn, creditHours] of [['NEP', 'Nepali', 5], ['MAT', 'Mathematics', 4]]) {
        const subject = await models.Subject.create({ school, grade, code, titleEn, creditHours });
        subjects[`${grade} ${code}`] = String(subject._id);
      }
      students[grade] = [id(), id()].map(String);
      for (const [index, student] of students[grade].entries()) {
        const parent = id();
        await rows('students').insertOne({
          _id: new mongoose.Types.ObjectId(student), school, name: `${grade} student ${index + 1}`, status: 'ACTIVE',
          enrollments: [{ school, grade, academicYearStart: 2083, rollNumber: String(index + 1) }],
        });
        await rows('parents').insertOne({ _id: parent, name: `Parent of ${student}`, status: 'ACTIVE', accessState: 'ACTIVATED' });
        await rows('parentstudentlinks').insertOne({ parent, student: new mongoose.Types.ObjectId(student), school, status: 'ACTIVE', canViewPortfolio: true });
      }
    }
    await service.saveScheme(actor, {
      revision: 0, default: { totalFullMarks: 100, theoryFullMarks: 50, internalFullMarks: 50, fields: [] }, subjects: [],
    });
    await service.createExam(actor, { academicYear: String(year._id), name: 'First Terminal Exam', issueDate: '2083/07/15' });
    const exams = Object.fromEntries((await models.Exam.find({ school }).lean()).map((row) => [row.grade, String(row._id)]));
    const f = { actor, year, subjects, students, exams };
    /** Type parts of a student's marks: `{ theory: 40, internal: { INT: 45 } }` or `{ absent: true }`. */
    f.mark = (grade, student, code, marks) => service.saveMarks(actor, {
      exam: exams[grade], entries: [{ student, subject: subjects[`${grade} ${code}`], ...marks }],
    });
    f.fill = async (grade, marks = { theory: 40, internal: { INT: 45 } }) => {
      for (const student of students[grade]) for (const code of ['NEP', 'MAT']) await f.mark(grade, student, code, marks);
    };
    f.publish = (grade) => service.publishExam(actor, { exam: exams[grade] });
    f.unpublish = (grade) => service.unpublishExam(actor, { exam: exams[grade] });
    f.cards = (grade) => models.Report.find({ school, grade }).sort({ 'snapshot.student.rollNumber': 1 }).lean();
    f.open = (card, by = actor) => corrections.loadInternalCorrection(by, { report: String(card._id) });
    /** Correct subjects of one card: `{ MAT: { theory: 30 } }`. */
    f.correct = async (card, marks, { reason = 'Mark typed wrongly', by = actor, seen } = {}) => {
      const opened = await f.open(card);
      return corrections.correctInternalCard(by, {
        report: String(card._id), reason, corrections: seen ?? opened.corrections.length,
        entries: Object.entries(marks).map(([code, parts]) => ({ subject: opened.subjects.find((row) => row.code === code).id, ...parts })),
      });
    };
    f.overview = (query = { exam: exams['Grade 1'] }) => service.loadPublishing(actor, query);
    f.teacher = async (name, { grade, code, status = 'ACTIVE' }) => {
      const teacher = id();
      await rows('teachers').insertOne({ _id: teacher, name, status: 'ACTIVE' });
      await rows('teachermemberships').insertOne({ teacher, school, status });
      await models.TeachingAssignment.create({ school, teacher, grade, subject: subjects[`${grade} ${code}`], assignmentType: 'SUBJECT_TEACHER', assignedBy: school });
      return String(teacher);
    };
    f.alerts = (student, targetRole = 'PARENT') => models.UserNotification
      .find({ targetRole, recipientStudent: student, category: 'RESULT', isDeleted: { $ne: true } }).sort({ publishedAt: 1, _id: 1 }).lean();
    return f;
  }

  const lineOf = (card, code) => card.snapshot.subjects.find((subject) => subject.code === code);

  it('puts every card of a grade out together, and refuses a mark saved at that moment', async () => {
    const f = await openSchool();
    await f.fill('Grade 1');
    const late = whilePublishing(models.Report.collection, () => f.mark('Grade 1', f.students['Grade 1'][1], 'NEP', { theory: 10 }));
    try {
      assert.deepEqual(await f.publish('Grade 1'), { published: 2 });
    } finally {
      late.restore();
    }
    const outcome = await late.outcome();
    assert.equal(outcome.status, 409, 'the late mark is refused, not lost');
    assert.match(outcome.message, /published/);
    const cards = await f.cards('Grade 1');
    assert.equal(cards.length, 2);
    for (const card of cards) {
      const mark = await models.Mark.findOne({ exam: card.exam, student: card.student, subject: f.subjects['Grade 1 NEP'] }).lean();
      assert.equal(lineOf(card, 'NEP').theory.obtained, mark.theory, 'a card always equals the marks');
    }
  });

  it('refuses attendance saved while the results go out, so no card misses it', async () => {
    const f = await openSchool();
    await f.fill('Grade 1');
    const [student] = f.students['Grade 1'];
    const late = whilePublishing(models.Report.collection, () => service.saveRecords(f.actor, {
      exam: f.exams['Grade 1'], section: '',
      rows: [{ student, revision: 0, attendance: { workingDays: 60, presentDays: 58 }, activityMarks: {} }],
    }));
    try {
      await f.publish('Grade 1');
    } finally {
      late.restore();
    }
    const outcome = await late.outcome();
    assert.equal(outcome.status, 409, 'the late attendance is refused, not lost');
    assert.match(outcome.message, /published/);
    assert.equal(await models.Record.countDocuments({ school: f.actor.school }), 0);
  });

  it('keeps both marks when two people type different parts at the same moment', async () => {
    const f = await openSchool();
    const cells = f.students['Grade 1'].flatMap((student) => ['NEP', 'MAT'].map((code) => [student, code]));
    await Promise.all(cells.flatMap(([student, code]) => [
      f.mark('Grade 1', student, code, { theory: 40 }),
      f.mark('Grade 1', student, code, { internal: { INT: 45 } }),
    ]));
    const saved = await models.Mark.find({ exam: f.exams['Grade 1'] }).lean();
    assert.deepEqual(saved.map((row) => [row.theory, row.internal.INT, row.total]), cells.map(() => [40, 45, 85]));
  });

  it('shows where every grade stands with the exam, and who still has marks to enter', async () => {
    const f = await openSchool();
    const states = async () => Object.fromEntries((await f.overview()).grades.map((row) => [row.grade, row.state]));
    // Grade 8 has no students, so it is not on the page.
    assert.deepEqual(await states(), { 'Grade 1': 'NOT_STARTED', 'Grade 2': 'NOT_STARTED' });

    const maya = await f.teacher('Maya Rai', { grade: 'Grade 2', code: 'MAT' });
    await f.teacher('Left Teacher', { grade: 'Grade 2', code: 'MAT', status: 'LEFT' });
    const [, second] = f.students['Grade 2'];
    await f.fill('Grade 1');
    await f.fill('Grade 2');
    await f.mark('Grade 2', second, 'MAT', { theory: null });
    const overview = await f.overview();
    assert.deepEqual(overview.exam, { id: f.exams['Grade 1'], name: 'First Terminal Exam', issueDate: '2083/07/15', academicYear: String(f.year._id) });
    const [ready, missing] = overview.grades;
    assert.deepEqual([ready.state, ready.toPublish, ready.exam], ['READY', 2, f.exams['Grade 1']]);
    // Half a mark is still missing: only a tap on "Didn't attempt" makes it NG.
    assert.deepEqual([missing.state, missing.missingMarks, missing.exam], ['MISSING', 1, f.exams['Grade 2']]);
    assert.deepEqual(missing.subjects, [{
      id: f.subjects['Grade 2 MAT'], titleEn: 'Mathematics', titleNe: '', missing: 1, students: ['Grade 2 student 2'], teachers: [{ id: maya, name: 'Maya Rai' }],
    }]);

    await models.Subject.updateOne({ _id: f.subjects['Grade 1 MAT'] }, { $set: { creditHours: null } });
    assert.equal((await states())['Grade 1'], 'CREDIT_HOURS');
    await models.Subject.updateOne({ _id: f.subjects['Grade 1 MAT'] }, { $set: { creditHours: 4 } });
    await f.publish('Grade 1');
    const [published] = (await f.overview()).grades;
    assert.deepEqual([published.state, published.published, published.total, published.toPublish], ['PUBLISHED', 2, 2, 0]);
    await models.Subject.updateMany({ school: f.actor.school, grade: 'Grade 2' }, { $set: { internalExamined: false } });
    assert.equal((await states())['Grade 2'], 'EMPTY');
  });

  it('gives one grade’s check the student, the subject, the empty part and the teacher', async () => {
    const f = await openSchool();
    const maya = await f.teacher('Maya Rai', { grade: 'Grade 2', code: 'MAT' });
    await f.fill('Grade 2');
    await f.mark('Grade 2', f.students['Grade 2'][0], 'NEP', { internal: { INT: null } });
    await f.mark('Grade 2', f.students['Grade 2'][1], 'MAT', { theory: null });
    const check = await f.overview({ exam: f.exams['Grade 1'], grade: 'Grade 2' });
    assert.deepEqual([check.exam, check.name, check.state, check.missingMarks], [f.exams['Grade 2'], 'First Terminal Exam', 'MISSING', 2]);
    // Only a blank written exam can be answered with "Didn't attempt".
    assert.deepEqual(check.missing.map((row) => [row.name, row.subjectEn, row.assessed, row.outcomes, row.parts, row.examBlank]), [
      ['Grade 2 student 1', 'Nepali', 1, 2, ['INT'], false],
      ['Grade 2 student 2', 'Mathematics', 1, 2, ['TH'], true],
    ]);
    assert.deepEqual(check.subjects.map((row) => row.teachers), [[], [{ id: maya, name: 'Maya Rai' }]]);
  });

  it('lists the year’s exams, and gives a grade added later its own copy', async () => {
    const f = await openSchool();
    await service.createExam(f.actor, { academicYear: String(f.year._id), name: 'Second Terminal Exam' });
    await rows('students').insertOne({
      _id: id(), school: new mongoose.Types.ObjectId(f.actor.school), name: 'New student', status: 'ACTIVE',
      enrollments: [{ school: new mongoose.Types.ObjectId(f.actor.school), grade: 'Grade 9', academicYearStart: 2083, rollNumber: '1' }],
    });
    await models.SchoolConfig.updateOne({ school: f.actor.school }, { $set: { grades: ['Grade 1', 'Grade 2', 'Grade 8', 'Grade 9'] } });
    const opened = await f.overview();
    assert.deepEqual(opened.exams.map((row) => row.name), ['First Terminal Exam', 'Second Terminal Exam']);
    assert.deepEqual(opened.grades.map((row) => [row.grade, row.state]), [['Grade 1', 'NOT_STARTED'], ['Grade 2', 'NOT_STARTED'], ['Grade 9', 'EMPTY']]);
    assert.ok(opened.grades[2].exam, 'Grade 9 has its own copy now');
    assert.equal((await f.overview({ academicYear: String(f.year._id) })).exam.name, 'Second Terminal Exam', 'the newest when none is asked for');
    // Opened from another grade's copy of the exam: still the same page.
    assert.deepEqual((await f.overview({ exam: f.exams['Grade 2'] })).grades.map((row) => row.exam), opened.grades.map((row) => row.exam));
  });

  it('alerts each family once, and stays silent when the same result is published again', async () => {
    const f = await openSchool();
    await f.fill('Grade 1');
    await f.publish('Grade 1');
    const [first, second] = f.students['Grade 1'];
    const before = await f.cards('Grade 1');
    const alerts = await f.alerts(first);
    assert.equal(alerts.length, 1);
    assert.equal(alerts[0].title, 'Student result published');
    assert.match(alerts[0].message, /Grade 1 student 1's Grade 1 First Terminal Exam/);
    assert.equal(alerts[0].actionUrl, `/parent/learning/cas/${before[0]._id}`);
    assert.equal((await f.alerts(first, 'STUDENT'))[0].href, `/student/learning/cas/${before[0]._id}`);

    await f.unpublish('Grade 1');
    assert.equal((await f.cards('Grade 1')).length, 0);
    assert.equal((await f.alerts(first)).length, 0);

    await f.publish('Grade 1');
    assert.deepEqual((await f.cards('Grade 1')).map((card) => String(card._id)), before.map((card) => String(card._id)));
    assert.deepEqual((await f.alerts(first)).map((row) => String(row._id)), [String(alerts[0]._id)]);

    await f.unpublish('Grade 1');
    await f.mark('Grade 1', first, 'MAT', { theory: 20 });
    await f.publish('Grade 1');
    assert.deepEqual((await f.alerts(first)).map((row) => row.title), ['Student result corrected']);
    assert.deepEqual((await f.alerts(second)).map((row) => row.title), ['Student result published']);
  });

  /** Grade 1 is out: the first student didn't sit the Mathematics paper, the second has every mark. */
  async function publishedWithNg() {
    const f = await openSchool();
    const [ram, sita] = f.students['Grade 1'];
    await f.fill('Grade 1');
    await f.mark('Grade 1', ram, 'MAT', { absent: true });
    await f.publish('Grade 1');
    return { f, ram, sita };
  }

  it('corrects one student’s card while the others stay out, and tells only that family', async () => {
    const { f, ram, sita } = await publishedWithNg();
    const [before, other] = await f.cards('Grade 1');
    assert.deepEqual([lineOf(before, 'MAT').grade, before.snapshot.gpa, before.snapshot.percent], ['NG', null, null]);

    const opened = await f.open(before);
    assert.deepEqual([opened.student.name, opened.exam.name, opened.grade, opened.corrections], ['Grade 1 student 1', 'First Terminal Exam', 'Grade 1', []]);
    const maths = opened.subjects.find((row) => row.code === 'MAT');
    assert.deepEqual([maths.grade, maths.notAttempted, maths.columns.map((column) => column.key)], ['NG', true, ['TH', 'INT']]);
    assert.equal(opened.year.id, String(before.academicYear), 'the way back opens the right year');
    assert.deepEqual(maths.entry, { theory: null, internal: { INT: 45 }, absent: true }, 'the internal marks are still there');

    const result = await f.correct(before, { MAT: { theory: 30 } }, { reason: 'Took the exam later' });
    assert.deepEqual(result.changes, [{
      subject: f.subjects['Grade 1 MAT'], titleEn: 'Mathematics', titleNe: '',
      from: { grade: 'NG', obtained: null, fullMarks: 100 }, to: { grade: 'B+', obtained: 75, fullMarks: 100 },
    }]);
    const [after, same] = await f.cards('Grade 1');
    assert.deepEqual(same, other, 'nobody else’s card moves');
    assert.deepEqual([String(after._id), after.publishedAt], [String(before._id), before.publishedAt], 'the same card, still published');
    // (5 × 3.6 + 4 × 3.2) / 9, and 160 of 200
    assert.deepEqual([after.snapshot.gpa, after.snapshot.obtained, after.snapshot.percent], [3.42, 160, 80]);
    assert.match(after.snapshot.correctedOn, /^\d{4}\/\d{2}\/\d{2}$/);
    assert.deepEqual(lineOf(after, 'NEP'), lineOf(before, 'NEP'));
    assert.deepEqual(Object.keys(after.snapshot).filter((key) => !(key in before.snapshot)), ['correctedOn']);

    // The marks behind the card say the same, with what they replaced.
    const mark = await models.Mark.findOne({ student: ram, subject: f.subjects['Grade 1 MAT'] }).lean();
    assert.deepEqual([mark.theory, mark.absent, mark.total, mark.revisions.at(-1).absent], [30, false, 75, true]);
    const [kept] = await models.Correction.find({ report: before._id }).lean();
    assert.deepEqual([kept.kind, kept.reason, kept.byName, kept.gpa], ['INTERNAL', 'Took the exam later', 'Test school', { from: null, to: 3.42 }]);

    assert.deepEqual((await f.alerts(ram)).map((row) => row.title), ['Student result published', 'Student result corrected']);
    assert.equal((await f.alerts(ram, 'STUDENT')).at(-1).title, 'Your result is corrected');
    assert.deepEqual((await f.alerts(sita)).map((row) => row.title), ['Student result published']);
    // Published all along, so everyone's marks stay locked.
    await assert.rejects(f.mark('Grade 1', ram, 'NEP', { theory: 10 }), { status: 409, message: /published/ });
  });

  it('refuses a correction without a reason, a change, every mark or the school', async () => {
    const { f, sita } = await publishedWithNg();
    const [, card] = await f.cards('Grade 1');
    await assert.rejects(f.correct(card, { MAT: { theory: 30 } }, { reason: ' ' }), /reason/i);
    await assert.rejects(f.correct(card, { MAT: { theory: 40 } }), { status: 409, message: /same as the card/ });
    await assert.rejects(f.correct(card, { MAT: { theory: null } }), { status: 409, message: /Mathematics.*missing/ });
    await assert.rejects(f.correct(card, { MAT: { theory: 51 } }), { status: 400, message: /cannot be more than 50/ });
    const teacher = { ...f.actor, id: await f.teacher('Maya Rai', { grade: 'Grade 1', code: 'MAT' }), role: 'TEACHER' };
    await assert.rejects(f.correct(card, { MAT: { theory: 30 } }, { by: teacher }), { status: 403 });
    await assert.rejects(f.open(card, teacher), { status: 403 });
    await assert.rejects(f.open(card, { ...f.actor, school: String(id()) }), { status: 404 });
    // Two people with the same card open: the second reads the first one's correction before adding to it.
    await f.correct(card, { NEP: { absent: true } });
    assert.deepEqual(lineOf((await f.cards('Grade 1'))[1], 'NEP').grade, 'NG');
    await assert.rejects(f.correct(card, { MAT: { theory: 30 } }, { seen: 0 }), { status: 409, message: /corrected while/ });
    assert.equal((await models.Mark.findOne({ student: sita, subject: f.subjects['Grade 1 MAT'] }).lean()).theory, 40, 'nothing of a refused correction stays');
    assert.equal(await models.Correction.countDocuments({ school: f.actor.school }), 1);

    await rows('students').updateOne({ _id: new mongoose.Types.ObjectId(sita) }, { $set: { status: 'TRANSFERRED_OUT' } });
    await assert.rejects(f.open(card), { status: 409, message: /no longer at the school/ });
    await f.unpublish('Grade 1');
    await assert.rejects(f.open(card), { status: 404 });
  });

  it('keeps the full marks and credit hours the card was printed with', async () => {
    const { f } = await publishedWithNg();
    // Since then the school moved to 75 + 25 and gave Mathematics other credit hours.
    const { scheme } = await service.getScheme(f.actor);
    await service.saveScheme(f.actor, { revision: scheme.revision, default: { totalFullMarks: 100, theoryFullMarks: 75, internalFullMarks: 25, fields: [] }, subjects: [] });
    await models.Subject.updateOne({ _id: f.subjects['Grade 1 MAT'] }, { $set: { creditHours: 1, internalMarks: { theoryFullMarks: 75, internalFullMarks: 25 } } });
    const [, card] = await f.cards('Grade 1');
    await f.correct(card, { MAT: { theory: 50, internal: { INT: 50 } } });
    const [, after] = await f.cards('Grade 1');
    const line = lineOf(after, 'MAT');
    assert.deepEqual([line.theory.fullMarks, line.internal.fullMarks, line.creditHours, line.grade], [50, 50, 4, 'A+']);
    assert.equal(after.snapshot.gpa, 3.78, '(5 × 3.6 + 4 × 4.0) / 9');
  });

  it('never brings back a card that is taken down at the same moment', async () => {
    const { f, ram } = await publishedWithNg();
    const [card] = await f.cards('Grade 1');
    const [, corrected] = await Promise.allSettled([f.unpublish('Grade 1'), f.correct(card, { MAT: { theory: 30 } })]);
    assert.equal((await f.cards('Grade 1')).length, 0);
    // Either the correction came first and its mark is kept, or it was refused whole.
    const mark = await models.Mark.findOne({ student: ram, subject: f.subjects['Grade 1 MAT'] }).lean();
    assert.equal(mark.theory, corrected.status === 'fulfilled' ? 30 : null);
    assert.equal(await models.Correction.countDocuments({ report: card._id }), corrected.status === 'fulfilled' ? 1 : 0);
  });

  it('gives no card to a student who takes none of the exam’s subjects', async () => {
    const f = await openSchool();
    await models.Subject.updateMany({ _id: { $in: [f.subjects['Grade 1 NEP'], f.subjects['Grade 1 MAT']] } }, { $set: { internalExamined: false } });
    await assert.rejects(f.publish('Grade 1'), { status: 409, message: /No subject of Grade 1 is in the internal exam/ });
    assert.equal((await f.cards('Grade 1')).length, 0);
  });

  it('changes the issue date after publishing, on every card of the exam', async () => {
    const f = await openSchool();
    await f.fill('Grade 1');
    await f.publish('Grade 1');
    await service.updateExam(f.actor, { id: f.exams['Grade 2'], issueDate: '2083/07/20' });
    assert.deepEqual((await f.cards('Grade 1')).map((card) => card.snapshot.issueDate), ['2083/07/20', '2083/07/20']);
    assert.deepEqual([...new Set((await models.Exam.find({ school: f.actor.school }).lean()).map((row) => row.issueDate))], ['2083/07/20']);
    // Anything else about a published exam still waits for an unpublish.
    await assert.rejects(service.updateExam(f.actor, { id: f.exams['Grade 1'], name: 'Another name' }), { status: 409, message: /Unpublish its results for Grade 1/ });
  });
});
