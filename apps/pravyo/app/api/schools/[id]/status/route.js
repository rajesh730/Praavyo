import mongoose from 'mongoose';
import { NextResponse } from 'next/server';
import { requireApiSession } from "@/lib/authz";
import connectDB from '@/lib/db';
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
import { publishWorkIndicatorsUpdate } from '@/lib/workIndicatorRealtime';
import { sendSchoolApprovalEmail } from '@/lib/emailService';
import { provisionDefaultCurriculum } from '@pravyo/cas/lib/casLibraryService';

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

        const previous = await User.findOne({ _id: id, role: 'SCHOOL_ADMIN' }).select('status email schoolName schoolPhone').lean();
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

        // Welcome email only when the school newly gains access; failures are
        // logged inside sendSchoolApprovalEmail and never block the update.
        const hadAccess = ['APPROVED', 'SUBSCRIBED'].includes(previous.status);
        const hasAccess = ['APPROVED', 'SUBSCRIBED'].includes(status);
        if (!hadAccess && hasAccess && previous.email) {
            sendSchoolApprovalEmail(previous.email, previous.schoolName || 'Your school');
        }
        if (!hadAccess && hasAccess) {
            await giveDefaultCurriculum(id, session.user.id);
        }

        publishWorkIndicatorsUpdate("school-status-updated", {
            schoolId: String(user._id),
            status: user.status,
        });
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
        const school = await User.findOne({ _id: id, role: 'SCHOOL_ADMIN' }).select('_id').lean();
        if (!school) return NextResponse.json({ message: 'School not found' }, { status: 404 });
        const schoolId = school._id;
        const [students, teacherMemberships, events, notices, configs, showcases, inquiries, apiKeys, participationRequests, trainingRegistrations] = await Promise.all([
            Student.countDocuments({ school: schoolId }),
            TeacherMembership.countDocuments({ school: schoolId }),
            Event.countDocuments({ $or: [{ school: schoolId }, { createdBy: schoolId }, { ownerId: schoolId }] }),
            Notice.countDocuments({ $or: [{ school: schoolId }, { author: schoolId }] }),
            SchoolConfig.countDocuments({ school: schoolId }),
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
            ['school settings', configs],
            ['showcase profiles', showcases],
            ['inquiries', inquiries],
            ['website API keys', apiKeys],
            ['participation requests', participationRequests],
            ['training registrations', trainingRegistrations],
        ].filter(([, count]) => count > 0);
        if (blockers.length) {
            return NextResponse.json({
                message: 'This school has linked records (' + blockers.map(([label, count]) => count + ' ' + label).join(', ') + '). Deactivate it instead so school history is preserved.',
                code: 'SCHOOL_HAS_LINKED_DATA',
            }, { status: 409 });
        }
        await User.deleteOne({ _id: schoolId, role: 'SCHOOL_ADMIN' });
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
