/**
 * What the Publish results page asks and sends, for CAS and for the Internal
 * Exam. They are two separate exams with their own APIs. A CAS exam is one
 * exam for every grade; an internal exam has its own copy per grade, so each
 * grade's line names the exam to work on (`line.exam`).
 *
 * A request that changes something is `[path, options]`, ready for run().
 */
const CAS_PUBLISHING = '/api/cas/results/exam-publishing';
const INTERNAL_PUBLISHING = '/api/cas/internal-exams/publish';
/** The screens with the published cards. */
const CAS_PUBLISHED = '/school/cas/published-results';
const INTERNAL_PUBLISHED = '/school/internal-exam/published-results';

const address = (path, values) => `${path}?${new URLSearchParams(values)}`;
const post = (path, body) => [path, { method: 'POST', body }];

/** One exam's grades; with no exam chosen, the year's current one. */
const overviewAt = (path) => ({ exam, academicYear }) => address(path, exam ? { exam } : { academicYear });

/** Another screen, opened on one grade: its address and the filters to choose there first (ScreenLink). */
const screen = (href, choices = {}) => ({ href, choices });
/** The screen that corrects one published card. */
const correctAt = (published) => (report) => address(`${published}/correct`, { report });
const subjects = (line) => screen('/school/dashboard?tab=subjects', { 'subjects:grade': line.grade });
const onInternalExam = (line) => ({ 'internal-exam:grade': line.grade, 'internal-exam:section': '', 'internal-exam:exam': line.exam });

export const PUBLISH_KINDS = {
  CAS: {
    manage: '/school/cas/exams',
    published: CAS_PUBLISHED,
    screens: {
      subjects,
      cards: (line) => screen('/school/cas/student-result', {
        'cas-result:grade': line.grade, 'cas-result:section': '', 'cas-result:exam': line.exam,
        'cas-result:themes': null, 'cas-result:search': '', 'cas-result:status': 'ALL',
      }),
      published: (line, student = '') => screen(CAS_PUBLISHED, {
        'cas-published:grade': line.grade, 'cas-published:section': '', 'cas-published:exam': line.exam,
        'cas-published:student': student, 'cas-published:search': '',
      }),
      correct: correctAt(CAS_PUBLISHED),
      marks: (line, row) => screen('/school/cas/assessment', {
        'cas-assessment:grade': line.grade, 'cas-assessment:section': '', 'cas-assessment:exam': line.exam,
        'cas-assessment:subject': row.subject, 'cas-assessment:student': row.student, 'cas-assessment:theme': '',
      }),
      // Teachers are chosen per exam, under Themes and teachers.
      teachers: (line, exam) => screen('/school/cas/exams', { 'cas-exams:year': exam.academicYear, 'cas-exams:grade': line.grade }),
    },
    overview: overviewAt(CAS_PUBLISHING),
    check: (line, exam) => address(CAS_PUBLISHING, { academicYear: exam.academicYear, grade: line.grade, exam: line.exam }),
    // `partly` accepts subjects with only some of their marks.
    publish: (line, exam, { partly = false } = {}) => post(CAS_PUBLISHING, {
      academicYear: exam.academicYear, grade: line.grade, exam: line.exam, action: 'publish', publishAnyway: partly,
    }),
    unpublish: (line, exam) => post(CAS_PUBLISHING, {
      academicYear: exam.academicYear, grade: line.grade, exam: line.exam, action: 'unpublish',
    }),
    remind: (line, exam) => post('/api/cas/results/remind', { academicYear: exam.academicYear, exam: line.exam, grade: line.grade }),
    notAttempted: (line, exam, tick) => post('/api/cas/not-attempted', {
      academicYear: exam.academicYear, exam: line.exam, grade: line.grade, ...tick,
    }),
    issueDate: (exam, issueDate) => ['/api/cas/exams', {
      method: 'PATCH', body: { exam: exam.id, academicYear: exam.academicYear, name: exam.name, issueDate },
    }],
  },
  INTERNAL: {
    manage: '/school/internal-exam/exams',
    published: INTERNAL_PUBLISHED,
    screens: {
      subjects,
      cards: (line) => screen('/school/internal-exam/results', onInternalExam(line)),
      published: (line, student = '') => screen(INTERNAL_PUBLISHED, {
        'internal-published:grade': line.grade, 'internal-published:section': '', 'internal-published:exam': line.exam,
        'internal-published:student': student, 'internal-published:search': '',
      }),
      correct: correctAt(INTERNAL_PUBLISHED),
      marks: (line) => screen('/school/internal-exam/marks', onInternalExam(line)),
      // Teachers get their grades and subjects on the Teachers page.
      teachers: () => screen('/school/dashboard?tab=teachers'),
    },
    overview: overviewAt(INTERNAL_PUBLISHING),
    check: (line) => address(INTERNAL_PUBLISHING, { exam: line.exam, grade: line.grade }),
    publish: (line) => post(INTERNAL_PUBLISHING, { exam: line.exam, publish: true }),
    unpublish: (line) => post(INTERNAL_PUBLISHING, { exam: line.exam, publish: false }),
    remind: (line) => post('/api/cas/internal-exams/remind', { exam: line.exam, grade: line.grade }),
    notAttempted: (line, exam, { student, subjects, notAttempted }) => ['/api/cas/internal-exams/marks', {
      method: 'PUT', body: { exam: line.exam, entries: subjects.map((subject) => ({ student, subject, absent: notAttempted })) },
    }],
    issueDate: (exam, issueDate) => ['/api/cas/internal-exams', { method: 'PATCH', body: { id: exam.id, issueDate } }],
  },
};

/**
 * Publish grades one after another, so each goes out complete before the next
 * begins. A refused grade keeps its reason, and the others still go out.
 */
export async function publishEach(lines, send, onStep) {
  const published = [];
  const refused = {};
  for (const [index, line] of lines.entries()) {
    onStep({ grade: line.grade, place: index + 1, of: lines.length });
    const { ok, error } = await send(line);
    if (ok) published.push(line.grade);
    else refused[line.grade] = error;
  }
  return { published, refused };
}

/**
 * What one grade's check still misses. The subjects a student was just `marked`
 * "Didn't attempt" in leave the list at once; the fresh check takes a moment.
 */
export const stillMissing = (missing = [], marked = null) => missing.filter(
  (row) => row.student !== marked?.student || !marked.subjects.includes(row.subject),
);

/** The page's grades with these ones out, until the server's fresh copy lands. */
export const markPublished = (overview, grades) => ({
  ...overview,
  grades: overview.grades.map((line) => (grades.includes(line.grade)
    ? { ...line, state: 'PUBLISHED', published: line.total, toPublish: 0 } : line)),
});
