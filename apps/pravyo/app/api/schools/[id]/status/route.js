import mongoose from 'mongoose';
import { NextResponse } from 'next/server';
import { requireApiSession } from "@/lib/auth/authz";
import connectDB from '@/lib/infrastructure/db';
import User from '@/models/User';
import Student from '@/models/Student';
import TeacherMembership from '@pravyo/db/models/TeacherMembership';
import Event from '@/models/Event';
import Notice from '@/models/Notice';
import SchoolConfig from '@pravyo/db/models/SchoolConfig';
import SchoolShowcaseProfile from '@/models/SchoolShowcaseProfile';
import SchoolInquiry from '@/models/SchoolInquiry';
import SchoolWebsiteApiKey from '@/models/SchoolWebsiteApiKey';
import ParticipationRequest from '@/models/ParticipationRequest';
import TrainingRegistration from '@/models/TrainingRegistration';
import CasSubject from '@pravyo/db/models/cas/CasSubject';
import CasLearningOutcome from '@pravyo/db/models/cas/CasLearningOutcome';
import CasExam from '@pravyo/db/models/cas/CasExam';
import CasAssessment from '@pravyo/db/models/cas/CasAssessment';
import CasReport from '@pravyo/db/models/cas/CasReport';
import InternalExam from '@pravyo/db/models/cas/InternalExam';
import InternalExamMark from '@pravyo/db/models/cas/InternalExamMark';
import { publishWorkIndicatorsUpdate } from '@/lib/notifications/workIndicatorRealtime';
import { emailTraining } from '@/lib/freeTraining/emailTraining';
import { sendSchoolApprovalEmail } from '@/lib/infrastructure/emailService';
import { provisionDefaultCurriculum } from '@pravyo/cas/lib/curriculum/casLibraryService';
import { recordActivity, actorFrom } from '@pravyo/db/platformTracking';

const STATUS_WORDS = {
    APPROVED: 'Approved',
    SUBSCRIBED: 'Activated',
    UNSUBSCRIBED: 'Deactivated',
    REJECTED: 'Rejected',
    PENDING: 'Moved back to pending',
};

/** The feed action for one status change: approval vs. re-activation, etc. */
function statusAction(from, to) {
    if (to === 'REJECTED') return 'SCHOOL_REJECTED';
    if (to === 'UNSUBSCRIBED') return 'SCHOOL_DEACTIVATED';
    if (to === 'APPROVED' && from === 'PENDING') return 'SCHOOL_APPROVED';
    if (['APPROVED', 'SUBSCRIBED'].includes(to)) return 'SCHOOL_ACTIVATED';
    return 'SCHOOL_STATUS_CHANGED';
}

/** True for the first caller only, so two clicks at once still send one welcome. */
async function claimWelcome(id) {
    const { modifiedCount } = await User.updateOne({ _id: id, welcomeEmailedAt: null }, { $set: { welcomeEmailedAt: new Date() } });
    return modifiedCount === 1;
}

export async function PUT(req, { params }) {
    try {
        const { session, error: authError } = await requireApiSession();
        if (authError) return authError;

        if (!session || session.user.role !== 'SUPER_ADMIN') {
            console.error("❌ Unauthorized - User is not SUPER_ADMIN");
            return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
        }

        // Await params for Next.js 15+
        const { id } = await params;
        const { status } = await req.json();

        if (!['PENDING', 'APPROVED', 'REJECTED', 'SUBSCRIBED', 'UNSUBSCRIBED'].includes(status)) {
            console.error("❌ Invalid status:", status);
            return NextResponse.json({ message: 'Invalid status' }, { status: 400 });
        }

        await connectDB();

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json({ message: 'School not found' }, { status: 404 });
        }

        const previous = await User.findOne({ _id: id, role: 'SCHOOL_ADMIN' }).select('status email schoolName principalName schoolPhone emailLanguage').lean();
        if (!previous) {
            console.error("❌ School not found with ID:", id);
            return NextResponse.json({ message: 'School not found' }, { status: 404 });
        }

        if (['APPROVED', 'SUBSCRIBED'].includes(status) && !String(previous.schoolPhone || '').trim()) {
            return NextResponse.json({
                message: 'A school phone number is required before this school can be activated.',
                code: 'SCHOOL_PHONE_REQUIRED',
            }, { status: 400 });
        }

        const user = await User.findOneAndUpdate(
            { _id: id, role: 'SCHOOL_ADMIN' },
            { $set: { status }, $inc: { authVersion: 1 } },
            { new: true, select: '-password' }
        );

        // One welcome per school, ever: when its registration is approved, not
        // when an account is opened again. A failed email never blocks the update.
        const hadAccess = ['APPROVED', 'SUBSCRIBED'].includes(previous.status);
        const hasAccess = ['APPROVED', 'SUBSCRIBED'].includes(status);
        if (['PENDING', 'REJECTED'].includes(previous.status) && hasAccess && previous.email && (await claimWelcome(id))) {
            // Awaited: on Vercel, work left running after the answer may never finish.
            const sent = await sendSchoolApprovalEmail(previous.email, { schoolName: previous.schoolName, principalName: previous.principalName, language: previous.emailLanguage });
            if (!sent?.success) await User.updateOne({ _id: id }, { $unset: { welcomeEmailedAt: 1 } });
            await emailTraining([{ email: previous.email, language: previous.emailLanguage }]);
        }
        if (!hadAccess && hasAccess) {
            await giveDefaultCurriculum(id, session.user.id);
        }

        publishWorkIndicatorsUpdate("school-status-updated", {
            schoolId: String(user._id),
            status: user.status,
        });
        if (previous.status !== status) {
            await recordActivity({
                action: statusAction(previous.status, status),
                actor: actorFrom(session),
                school: { id: user._id, name: user.schoolName },
                target: { type: 'School', id: user._id, name: user.schoolName },
                summary: `${STATUS_WORDS[status] || 'Changed'} ${user.schoolName || 'school'}`,
                details: { from: previous.status, to: status },
                req,
            });
        }
        return NextResponse.json({
            message: 'Status updated',
            user: {
                id: String(user._id),
                schoolName: user.schoolName,
                email: user.email,
                schoolPhone: user.schoolPhone || '',
                status: user.status,
            },
        }, { status: 200 });
    } catch (error) {
        console.error('❌ Error updating status:', error.message);
        return NextResponse.json({ message: 'Error updating status', error: error.message }, { status: 500 });
    }
}

export async function PATCH(req, { params }) {
    try {
        const { session, error: authError } = await requireApiSession();
        if (authError) return authError;
        if (!session || session.user.role !== 'SUPER_ADMIN') {
            return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
        }

        const { id } = await params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json({ message: 'School not found' }, { status: 404 });
        }
        const body = await req.json().catch(() => ({}));
        const fields = {
            schoolName: 160,
            principalName: 120,
            principalPhone: 40,
            schoolPhone: 40,
            schoolLocation: 240,
            province: 120,
            district: 120,
            municipality: 120,
            ward: 20,
            tole: 120,
            streetAddress: 240,
            postalCode: 30,
            website: 300,
        };
        const updates = {};
        for (const [field, maxLength] of Object.entries(fields)) {
            if (Object.prototype.hasOwnProperty.call(body, field)) {
                updates[field] = String(body[field] || '').replace(/\s+/g, ' ').trim().slice(0, maxLength);
            }
        }

        const existing = await User.findOne({ _id: id, role: 'SCHOOL_ADMIN' }).select('schoolPhone').lean();
        if (!existing) return NextResponse.json({ message: 'School not found' }, { status: 404 });
        const resultingPhone = updates.schoolPhone === undefined
            ? String(existing.schoolPhone || '').trim()
            : updates.schoolPhone;
        if (!resultingPhone) {
            return NextResponse.json({
                message: 'School phone number is required. Add it before saving school details.',
                code: 'SCHOOL_PHONE_REQUIRED',
            }, { status: 400 });
        }
        if (updates.schoolName !== undefined && !updates.schoolName) {
            return NextResponse.json({ message: 'School name is required' }, { status: 400 });
        }
        if (!Object.keys(updates).length) {
            return NextResponse.json({ message: 'Choose a school detail to update' }, { status: 400 });
        }

        const school = await User.findOneAndUpdate(
            { _id: id, role: 'SCHOOL_ADMIN' },
            { $set: updates, $inc: { authVersion: 1 } },
            { new: true, runValidators: true, select: '-password' }
        ).lean();
        if (!school) return NextResponse.json({ message: 'School not found' }, { status: 404 });
        await recordActivity({
            action: 'SCHOOL_DETAILS_UPDATED',
            actor: actorFrom(session),
            school: { id: school._id, name: school.schoolName },
            target: { type: 'School', id: school._id, name: school.schoolName },
            summary: `Edited ${school.schoolName || 'school'} details: ${Object.keys(updates).join(', ')}`,
            details: { fields: Object.keys(updates) },
            req,
        });
        return NextResponse.json({
            message: 'School details updated',
            school: {
                id: String(school._id),
                schoolName: school.schoolName,
                principalName: school.principalName || '',
                email: school.email,
                schoolPhone: school.schoolPhone || '',
                schoolLocation: school.schoolLocation || '',
                province: school.province || '',
                district: school.district || '',
                municipality: school.municipality || '',
                ward: school.ward || '',
                tole: school.tole || '',
                streetAddress: school.streetAddress || '',
                postalCode: school.postalCode || '',
                website: school.website || '',
                status: school.status,
            },
        }, { status: 200 });
    } catch (error) {
        console.error('âŒ Error updating school details:', error.message);
        return NextResponse.json({ message: 'Error updating school details', error: error.message }, { status: 500 });
    }
}

export async function DELETE(req, { params }) {
    try {
        const { session, error: authError } = await requireApiSession();
        if (authError) return authError;
        if (!session || session.user.role !== 'SUPER_ADMIN') {
            return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
        }

        const { id } = await params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return NextResponse.json({ message: 'School not found' }, { status: 404 });
        }
        await connectDB();
        const school = await User.findOne({ _id: id, role: 'SCHOOL_ADMIN' }).select('_id schoolName email status').lean();
        if (!school) return NextResponse.json({ message: 'School not found' }, { status: 404 });
        const schoolId = school._id;
        // Registration creates SchoolConfig and approval copies the default
        // curriculum (CasSubject + CasLearningOutcome). Those are setup, not
        // school history: they never block a delete and go with the account.
        // Anything the school actually did still blocks it.
        const [students, teacherMemberships, events, notices, casExams, casAssessments, casReports, internalExams, internalMarks, showcases, inquiries, apiKeys, participationRequests, trainingRegistrations] = await Promise.all([
            Student.countDocuments({ school: schoolId }),
            TeacherMembership.countDocuments({ school: schoolId }),
            Event.countDocuments({ $or: [{ school: schoolId }, { createdBy: schoolId }, { ownerId: schoolId }] }),
            Notice.countDocuments({ $or: [{ school: schoolId }, { author: schoolId }] }),
            CasExam.countDocuments({ school: schoolId }),
            CasAssessment.countDocuments({ school: schoolId }),
            CasReport.countDocuments({ school: schoolId }),
            InternalExam.countDocuments({ school: schoolId }),
            InternalExamMark.countDocuments({ school: schoolId }),
            SchoolShowcaseProfile.countDocuments({ school: schoolId }),
            SchoolInquiry.countDocuments({ school: schoolId }),
            SchoolWebsiteApiKey.countDocuments({ school: schoolId }),
            ParticipationRequest.countDocuments({ school: schoolId }),
            TrainingRegistration.countDocuments({ school: schoolId }),
        ]);
        const blockers = [
            ['students', students],
            ['teacher memberships', teacherMemberships],
            ['events', events],
            ['notices', notices],
            ['CAS exams', casExams],
            ['CAS assessments', casAssessments],
            ['CAS report cards', casReports],
            ['internal exams', internalExams],
            ['internal exam marks', internalMarks],
            ['showcase profiles', showcases],
            ['inquiries', inquiries],
            ['website API keys', apiKeys],
            ['participation requests', participationRequests],
            ['training registrations', trainingRegistrations],
        ].filter(([, count]) => count > 0);
        if (blockers.length) {
            await recordActivity({
                action: 'SCHOOL_DELETE_BLOCKED',
                actor: actorFrom(session),
                school: { id: schoolId, name: school.schoolName },
                target: { type: 'School', id: schoolId, name: school.schoolName },
                summary: `Tried to delete ${school.schoolName || 'school'}; kept because it has ${blockers.map(([label, count]) => count + ' ' + label).join(', ')}`,
                details: { linked: Object.fromEntries(blockers) },
                req,
            });
            return NextResponse.json({
                message: 'This school has linked records (' + blockers.map(([label, count]) => count + ' ' + label).join(', ') + '). Deactivate it instead so school history is preserved.',
                code: 'SCHOOL_HAS_LINKED_DATA',
            }, { status: 409 });
        }
        // Account first: if setup cleanup then fails, only orphaned setup
        // rows remain, never a school with half its configuration gone.
        await User.deleteOne({ _id: schoolId, role: 'SCHOOL_ADMIN' });
        const cleanup = await Promise.allSettled([
            SchoolConfig.deleteMany({ school: schoolId }),
            CasSubject.deleteMany({ school: schoolId }),
            CasLearningOutcome.deleteMany({ school: schoolId }),
        ]);
        cleanup.forEach((result, index) => {
            if (result.status === 'rejected') {
                console.error('[schools] setup cleanup failed after delete', String(schoolId), index, result.reason?.message);
            }
        });
        publishWorkIndicatorsUpdate("school-deleted", { schoolId: String(schoolId) });
        // The school row is gone, so its name and email are kept in the entry.
        await recordActivity({
            action: 'SCHOOL_DELETED',
            actor: actorFrom(session),
            school: { id: schoolId, name: school.schoolName },
            target: { type: 'School', id: schoolId, name: school.schoolName },
            summary: `Deleted ${school.schoolName || 'school'} (${school.email || 'no email'})`,
            details: { email: school.email || '', status: school.status || '' },
            req,
        });
        return NextResponse.json({ message: 'School deleted', id: String(schoolId) }, { status: 200 });
    } catch (error) {
        console.error('âŒ Error deleting school:', error.message);
        return NextResponse.json({ message: 'Error deleting school', error: error.message }, { status: 500 });
    }
}

/**
 * Copy the default CAS curriculum (Grades 1–5) into a newly approved school.
 *
 * Only library subjects the school has not received before are copied, so a
 * re-approval or double-click never duplicates, and a subject the school
 * deleted never returns. A failure never blocks the approval itself; the
 * backfill script (npm run provision:curriculum) completes it later.
 */
async function giveDefaultCurriculum(schoolId, approvedBy) {
    try {
        const school = await User.findOne({ _id: schoolId, role: 'SCHOOL_ADMIN' }).select('casDefaultSubjects').lean();
        if (!school) return;
        const result = await provisionDefaultCurriculum(schoolId, {
            createdBy: approvedBy || null,
            received: school.casDefaultSubjects || [],
        });
        if (result.copied.length) {
            await User.updateOne({ _id: schoolId }, { $addToSet: { casDefaultSubjects: { $each: result.copied } } });
        }
        if (result.error) throw result.error;
        console.info('[cas] default curriculum for school', String(schoolId),
            { subjects: result.subjects, themes: result.themes, outcomes: result.outcomes, skippedGrades: result.skippedGrades });
    } catch (error) {
        console.error('[cas] default curriculum copy failed for school', String(schoolId), error.message);
    }
}
