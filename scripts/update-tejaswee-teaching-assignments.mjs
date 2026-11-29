import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import connectDB from '@pravyo/db';
import User from '@pravyo/db/models/User';
import Teacher from '@pravyo/db/models/Teacher';
import Student from '@pravyo/db/models/Student';
import TeacherMembership from '@pravyo/db/models/TeacherMembership';
import TeacherTeachingAssignment from '@pravyo/db/models/TeacherTeachingAssignment';
import CasSubject from '@pravyo/db/models/cas/CasSubject';
import { generateStrongPassword } from '../apps/pravyo/lib/passwordGenerator.js';

/**
 * Reconciles the Grade 1-5 teacher / subject list supplied by Tejeswee
 * Paathshala on 2026-11-29. This is deliberately additive:
 *
 * - it creates only the accounts, memberships, subject-register rows and
 *   subject-teacher assignments named in that source;
 * - it never removes an unrelated responsibility, changes a password, or
 *   changes school configuration / curriculum / marks;
 * - it uses a transaction, so a failed run cannot leave a partly updated
 *   roster.
 *
 * The source deliberately lists Grade 2 Nepali for BOTH Sungnima Panta and
 * Menuka Danuwar. Both rows are retained; the platform supports co-teachers.
 * Rows explicitly marked "not specified" do not create assignments. The
 * source's blank Grade 4 Computer/G.K. teacher was clarified by the owner on
 * 2026-11-29: Panish Lama teaches Computer / G.K. in both Grades 4 and 5.
 *
 * Usage:
 *   node scripts/update-tejaswee-teaching-assignments.mjs --dry-run
 *   node scripts/update-tejaswee-teaching-assignments.mjs --apply [--credentials C:\path\to\new-teacher-credentials.csv]
 *
 * The credentials CSV is required only when an apply run creates accounts with
 * strong random passwords. Keep it outside the repository and hand it only to
 * the authorised school administrator.
 */

dotenv.config({ path: 'apps/pravyo/.env.local', quiet: true });
dotenv.config({ path: '.env.local', quiet: true });

const SCHOOL_ID = '6a8e95eb0ededff148af938e';
const SCHOOL_NAME = /tejaswee\s+pathshala/i;
const EMAIL_DOMAIN = 'tejaswee.praavyo.com';
const USERNAME_PATTERN = /^[a-z][a-z0-9._-]{2,39}$/;

const GRADE_1 = 'Grade 1';
const GRADE_2 = 'Grade 2';
const GRADE_3 = 'Grade 3';
const GRADE_4 = 'Grade 4';
const GRADE_5 = 'Grade 5';

// Existing register entries are mapped to the document's terminology:
// Serofero -> Our Surroundings, H.P.E. -> Health, Physical and Creative Arts,
// and Social Studies -> Social Studies and Human Value Education.
const SUBJECTS = [
  { grade: GRADE_1, code: 'MATH', titleEn: 'Mathematics' },
  { grade: GRADE_1, code: 'SCI', titleEn: 'Science' },
  { grade: GRADE_1, code: 'NEP', titleEn: 'Nepali' },
  { grade: GRADE_1, code: 'SURR', titleEn: 'Our Surroundings' },
  { grade: GRADE_1, code: 'LC', titleEn: 'Local Curriculum' },
  { grade: GRADE_2, code: 'ENG', titleEn: 'English' },
  { grade: GRADE_2, code: 'MATH', titleEn: 'Mathematics' },
  { grade: GRADE_2, code: 'NEP', titleEn: 'Nepali' },
  { grade: GRADE_2, code: 'SURR', titleEn: 'Our Surroundings' },
  { grade: GRADE_2, code: 'SCI', titleEn: 'Science' },
  { grade: GRADE_2, code: 'LC', titleEn: 'Local Curriculum' },
  { grade: GRADE_2, code: 'COMP', titleEn: 'Computer' },
  { grade: GRADE_3, code: 'ENG', titleEn: 'English' },
  { grade: GRADE_3, code: 'MATH', titleEn: 'Mathematics' },
  { grade: GRADE_3, code: 'NEP', titleEn: 'Nepali' },
  { grade: GRADE_3, code: 'SURR', titleEn: 'Our Surroundings' },
  { grade: GRADE_3, code: 'LC', titleEn: 'Local Curriculum' },
  { grade: GRADE_3, code: 'SCI', titleEn: 'Science' },
  { grade: GRADE_3, code: 'COMP', titleEn: 'Computer' },
  { grade: GRADE_4, code: 'ENG', titleEn: 'English' },
  { grade: GRADE_4, code: 'SCI', titleEn: 'Science and Technology' },
  { grade: GRADE_4, code: 'HPA', titleEn: 'Health, Physical and Creative Arts' },
  { grade: GRADE_4, code: 'MATH', titleEn: 'Mathematics' },
  { grade: GRADE_4, code: 'NEP', titleEn: 'Nepali' },
  { grade: GRADE_4, code: 'SOC', titleEn: 'Social Studies and Human Value Education' },
  { grade: GRADE_4, code: 'CGK', titleEn: 'Computer / G.K.' },
  { grade: GRADE_5, code: 'ENG', titleEn: 'English' },
  { grade: GRADE_5, code: 'SCI', titleEn: 'Science and Technology' },
  { grade: GRADE_5, code: 'HPA', titleEn: 'Health, Physical and Creative Arts' },
  { grade: GRADE_5, code: 'MATH', titleEn: 'Mathematics' },
  { grade: GRADE_5, code: 'NEP', titleEn: 'Nepali' },
  { grade: GRADE_5, code: 'SOC', titleEn: 'Social Studies and Human Value Education' },
  { grade: GRADE_5, code: 'CGK', titleEn: 'Computer / G.K.' },
];

const TEACHERS = [
  { name: 'Samjhana Karki' },
  { name: 'Devi Sigdel' },
  { name: 'Sungnima Panta' },
  { name: 'Rakshya Sing' },
  { name: 'Sarala Poudel' },
  { name: 'Sanjita Shrestha' },
  { name: 'Menuka Danuwar' },
  { name: 'Sabina Khadka' },
  // Correct the display name while retaining the established username/login.
  { name: 'Youkti Upadhya', aliases: ['Youkti Upadhay'] },
  { name: 'Yubina Ghimire' },
  { name: 'Ravi Magar' },
  { name: 'Saraswoti Dhalkoti' },
  { name: 'Panish Lama' },
  // The supplied source has no surname; do not invent one.
  { name: 'Shreesha' },
  { name: 'Arnav Sarkar' },
  { name: 'Rojina Bhujel' },
];

const ASSIGNMENTS = [
  ['Samjhana Karki', GRADE_1, 'MATH'], ['Samjhana Karki', GRADE_1, 'SCI'],
  ['Devi Sigdel', GRADE_1, 'NEP'], ['Devi Sigdel', GRADE_1, 'SURR'], ['Devi Sigdel', GRADE_1, 'LC'],

  ['Sungnima Panta', GRADE_2, 'SURR'], ['Sungnima Panta', GRADE_2, 'LC'], ['Sungnima Panta', GRADE_2, 'NEP'],
  ['Rakshya Sing', GRADE_2, 'SCI'], ['Rakshya Sing', GRADE_2, 'COMP'],
  ['Sarala Poudel', GRADE_2, 'ENG'], ['Sanjita Shrestha', GRADE_2, 'MATH'], ['Menuka Danuwar', GRADE_2, 'NEP'],

  ['Sungnima Panta', GRADE_3, 'LC'], ['Sungnima Panta', GRADE_3, 'SURR'],
  ['Rakshya Sing', GRADE_3, 'SCI'], ['Sarala Poudel', GRADE_3, 'ENG'],
  ['Sanjita Shrestha', GRADE_3, 'MATH'], ['Menuka Danuwar', GRADE_3, 'NEP'], ['Shreesha', GRADE_3, 'COMP'],

  ['Sabina Khadka', GRADE_4, 'ENG'], ['Arnav Sarkar', GRADE_4, 'SCI'], ['Arnav Sarkar', GRADE_4, 'HPA'],
  ['Youkti Upadhya', GRADE_4, 'MATH'], ['Yubina Ghimire', GRADE_4, 'NEP'], ['Ravi Magar', GRADE_4, 'SOC'], ['Panish Lama', GRADE_4, 'CGK'],

  ['Sabina Khadka', GRADE_5, 'ENG'], ['Arnav Sarkar', GRADE_5, 'SCI'], ['Arnav Sarkar', GRADE_5, 'HPA'],
  ['Youkti Upadhya', GRADE_5, 'MATH'], ['Ravi Magar', GRADE_5, 'NEP'], ['Saraswoti Dhalkoti', GRADE_5, 'SOC'],
  ['Panish Lama', GRADE_5, 'CGK'],
];

function usage() {
  throw new Error('Choose exactly one mode: --dry-run or --apply. Use --credentials <outside-repo CSV path> when the update creates teacher accounts.');
}

function parseArgs() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const apply = args.includes('--apply');
  if (dryRun === apply) usage();
  const at = args.indexOf('--credentials');
  const credentialsPath = at === -1 ? null : args[at + 1];
  if (at !== -1 && (!credentialsPath || credentialsPath.startsWith('--'))) usage();
  const known = new Set(['--dry-run', '--apply', '--credentials', credentialsPath]);
  if (args.some((argument) => !known.has(argument))) usage();
  return { dryRun, apply, credentialsPath };
}

function key(grade, code) {
  return `${grade}\u0000${code}`;
}

function nameKey(value) {
  return String(value || '').trim().toLocaleLowerCase();
}

function accountSeed(name) {
  return (String(name).toLowerCase().match(/[a-z0-9]+/g) || []).join('.') || 'teacher';
}

function csv(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

function outsideWorkspace(filePath) {
  const target = path.resolve(filePath);
  const relative = path.relative(process.cwd(), target);
  if (!relative || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))) {
    throw new Error('Credentials CSV must be outside this repository.');
  }
  if (fs.existsSync(target)) throw new Error('Refusing to overwrite an existing credentials CSV. Choose a new filename.');
  if (!fs.existsSync(path.dirname(target))) throw new Error('Credentials CSV parent folder does not exist.');
  return target;
}

async function uniqueUsername(name) {
  const base = accountSeed(name).slice(0, 34);
  for (let suffix = 0; suffix < 1000; suffix += 1) {
    const candidate = suffix ? `${base.slice(0, 40 - String(suffix).length - 1)}.${suffix}` : base;
    if (!USERNAME_PATTERN.test(candidate)) continue;
    const [teacher, student] = await Promise.all([Teacher.exists({ username: candidate }), Student.exists({ username: candidate })]);
    if (!teacher && !student) return candidate;
  }
  throw new Error(`No safe username is available for ${name}.`);
}

async function buildPlan(school) {
  const existingSubjects = await CasSubject.find({ school: school._id }).select('_id grade code titleEn sequence status').lean();
  const bySubjectKey = new Map(existingSubjects.map((row) => [key(row.grade, row.code), row]));
  const nextSequence = new Map();
  for (const row of existingSubjects) nextSequence.set(row.grade, Math.max(nextSequence.get(row.grade) || 0, row.sequence || 0));

  const subjectPlan = SUBJECTS.map((expected) => {
    const current = bySubjectKey.get(key(expected.grade, expected.code));
    if (current && (current.status !== 'ACTIVE' || nameKey(current.titleEn) !== nameKey(expected.titleEn))) {
      throw new Error(`${expected.grade} ${expected.code} already belongs to "${current.titleEn}" (${current.status}); refusing to repurpose it.`);
    }
    const sequence = current ? current.sequence : (nextSequence.set(expected.grade, (nextSequence.get(expected.grade) || 0) + 1), nextSequence.get(expected.grade));
    return { ...expected, current, sequence };
  });

  const names = TEACHERS.flatMap((teacher) => [teacher.name, ...(teacher.aliases || [])]);
  const matchingTeachers = await Teacher.find({ name: { $in: names } }).select('_id name email username school status isDeleted').lean();
  const byName = new Map();
  for (const teacher of matchingTeachers) {
    const found = byName.get(nameKey(teacher.name)) || [];
    found.push(teacher);
    byName.set(nameKey(teacher.name), found);
  }
  const memberships = matchingTeachers.length
    ? await TeacherMembership.find({ school: school._id, teacher: { $in: matchingTeachers.map((teacher) => teacher._id) } }).select('teacher status').lean()
    : [];
  const membershipByTeacher = new Map(memberships.map((membership) => [String(membership.teacher), membership]));
  const teacherPlan = [];

  for (const expected of TEACHERS) {
    const candidates = [expected.name, ...(expected.aliases || [])]
      .flatMap((candidate) => byName.get(nameKey(candidate)) || []);
    const distinct = [...new Map(candidates.map((candidate) => [String(candidate._id), candidate])).values()];
    if (distinct.length > 1) throw new Error(`More than one existing account matches ${expected.name}; resolve it manually before running this update.`);
    const current = distinct[0] || null;
    const membership = current ? membershipByTeacher.get(String(current._id)) : null;
    if (membership && membership.status !== 'ACTIVE') {
      throw new Error(`${expected.name} has a ${membership.status} membership at Tejaswee. Rejoin or activate them in the school before assigning subjects.`);
    }
    teacherPlan.push({ expected, current, membership });
  }

  const newTeachers = teacherPlan.filter((row) => !row.current);
  if (newTeachers.length) {
    const emails = newTeachers.map(({ expected }) => `${accountSeed(expected.name)}@${EMAIL_DOMAIN}`);
    const conflicts = await Promise.all([
      Teacher.find({ email: { $in: emails } }).select('email').lean(),
      User.find({ email: { $in: emails } }).select('email').lean(),
    ]);
    const occupied = conflicts.flat().map((row) => row.email).filter(Boolean);
    if (occupied.length) throw new Error(`Placeholder email already belongs to another account: ${occupied.join(', ')}.`);
  }

  const subjectByKey = new Map(subjectPlan.map((row) => [key(row.grade, row.code), row]));
  const teacherByName = new Map(teacherPlan.map((row) => [row.expected.name, row]));
  const assignmentPlan = ASSIGNMENTS.map(([teacherName, grade, code]) => {
    const teacher = teacherByName.get(teacherName);
    const subject = subjectByKey.get(key(grade, code));
    if (!teacher || !subject) throw new Error(`Broken source mapping: ${teacherName}, ${grade}, ${code}.`);
    return { teacher, subject, grade, code };
  });

  return { subjectPlan, teacherPlan, assignmentPlan };
}

function printPlan(school, plan, dryRun) {
  const createdSubjects = plan.subjectPlan.filter((row) => !row.current);
  const createdTeachers = plan.teacherPlan.filter((row) => !row.current);
  const addedMemberships = plan.teacherPlan.filter((row) => !row.membership);
  console.log(`School: ${school.schoolName}`);
  console.log(dryRun ? 'Mode: DRY RUN - no database data will be changed.' : 'Mode: APPLY - committing one transaction.');
  console.log(`Subjects: ${createdSubjects.length} to create, ${plan.subjectPlan.length - createdSubjects.length} already present.`);
  createdSubjects.forEach((row) => console.log(`  + ${row.grade} | ${row.code} | ${row.titleEn}`));
  console.log(`Teachers: ${createdTeachers.length} accounts to create, ${plan.teacherPlan.length - createdTeachers.length} already present.`);
  createdTeachers.forEach((row) => console.log(`  + ${row.expected.name}`));
  console.log(`Memberships: ${addedMemberships.length} to add.`);
  console.log(`Subject-teacher assignments: ${plan.assignmentPlan.length} to ensure (additive; no existing assignments removed).`);
  console.log('Source notes retained: Grade 2 Nepali has both listed teachers; Grade 1 English and unspecified Grade 4/5 rows remain unassigned. Grade 4 Computer/G.K. is assigned to Panish Lama per the owner\'s follow-up.');
}

async function applyPlan(school, plan) {
  const credentials = [];
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const subjectIds = new Map();
      for (const row of plan.subjectPlan) {
        if (row.current) {
          subjectIds.set(key(row.grade, row.code), row.current._id);
          continue;
        }
        const [created] = await CasSubject.create([{
          school: school._id,
          grade: row.grade,
          code: row.code,
          titleEn: row.titleEn,
          titleNe: '',
          sequence: row.sequence,
          creditHours: null,
          taught: true,
          examined: true,
          kind: 'COMPULSORY',
          optionalGroup: '',
          sections: [],
          status: 'ACTIVE',
          createdBy: school._id,
        }], { session });
        subjectIds.set(key(row.grade, row.code), created._id);
      }

      const teacherIds = new Map();
      for (const row of plan.teacherPlan) {
        let teacher = row.current;
        if (!teacher) {
          const username = await uniqueUsername(row.expected.name);
          const password = generateStrongPassword();
          const email = `${accountSeed(row.expected.name)}@${EMAIL_DOMAIN}`;
          [teacher] = await Teacher.create([{
            name: row.expected.name,
            email,
            username,
            password: await bcrypt.hash(password, 10),
            subject: 'General',
            school: school._id,
            roles: ['MENTOR'],
          }], { session });
          credentials.push({ name: teacher.name, username, password, email });
        } else if (teacher.name !== row.expected.name) {
          await Teacher.updateOne({ _id: teacher._id }, { $set: { name: row.expected.name } }, { session });
        }
        teacherIds.set(row.expected.name, teacher._id);
        if (!row.membership) {
          await TeacherMembership.create([{
            teacher: teacher._id,
            school: school._id,
            status: 'ACTIVE',
            addedBy: school._id,
          }], { session });
        }
      }

      for (const row of plan.assignmentPlan) {
        const teacher = teacherIds.get(row.teacher.expected.name);
        const subject = subjectIds.get(key(row.grade, row.code));
        await TeacherTeachingAssignment.updateOne(
          { school: school._id, teacher, grade: row.grade, assignmentType: 'SUBJECT_TEACHER', subject },
          { $setOnInsert: { school: school._id, teacher, grade: row.grade, assignmentType: 'SUBJECT_TEACHER', subject, assignedBy: school._id } },
          { upsert: true, session },
        );
      }
    });
  } finally {
    await session.endSession();
  }
  return credentials;
}

async function verify(school, expectedAssignmentCount) {
  const [subjects, assignments] = await Promise.all([
    CasSubject.find({ school: school._id, $or: SUBJECTS.map((row) => ({ grade: row.grade, code: row.code, status: 'ACTIVE' })) })
      .select('grade code titleEn').lean(),
    TeacherTeachingAssignment.find({ school: school._id, assignmentType: 'SUBJECT_TEACHER' }).select('teacher grade subject').lean(),
  ]);
  const foundSubjects = new Set(subjects.map((row) => key(row.grade, row.code)));
  const missingSubjects = SUBJECTS.filter((row) => !foundSubjects.has(key(row.grade, row.code)));
  if (missingSubjects.length) throw new Error(`Verification failed: missing subject register rows for ${missingSubjects.map((row) => `${row.grade} ${row.code}`).join(', ')}.`);
  if (assignments.length < expectedAssignmentCount) throw new Error(`Verification failed: only ${assignments.length} subject-teacher assignments exist; expected at least ${expectedAssignmentCount}.`);
  console.log(`Verified: ${SUBJECTS.length} required subject rows and at least ${expectedAssignmentCount} subject-teacher assignments are present.`);
}

async function main() {
  const { dryRun, apply, credentialsPath } = parseArgs();
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');
  await connectDB();
  const school = await User.findOne({ _id: SCHOOL_ID, role: 'SCHOOL_ADMIN' }).select('_id schoolName').lean();
  if (!school || !SCHOOL_NAME.test(school.schoolName || '')) throw new Error('Tejaswee Pathshala was not found at the expected school ID.');

  const plan = await buildPlan(school);
  printPlan(school, plan, dryRun);
  if (dryRun) return;

  const createsAccounts = plan.teacherPlan.some((row) => !row.current);
  if (createsAccounts && !credentialsPath) {
    throw new Error('This update creates teacher accounts, so --credentials <outside-repo CSV path> is required.');
  }
  const credentialOutput = createsAccounts ? outsideWorkspace(credentialsPath) : null;

  const credentials = await applyPlan(school, plan);
  if (credentials.length) {
    const header = ['Name', 'Username', 'Password', 'Email (placeholder)'];
    fs.writeFileSync(credentialOutput, [header, ...credentials.map((row) => [row.name, row.username, row.password, row.email])]
      .map((row) => row.map(csv).join(',')).join('\n'), { encoding: 'utf8', mode: 0o600, flag: 'wx' });
    console.log(`Credentials CSV written for ${credentials.length} new teacher accounts.`);
  } else {
    console.log('No new teacher accounts were needed; no credentials CSV was written.');
  }
  await verify(school, plan.assignmentPlan.length);
}

main()
  .catch((error) => {
    console.error(`Teacher assignment update failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
