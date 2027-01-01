import { NextResponse } from 'next/server';
import { requireApiSession } from "@/lib/auth/authz";
import connectDB from '@/lib/infrastructure/db';
import User from '@/models/User';
import SchoolConfig from '@pravyo/db/models/SchoolConfig';

export async function GET(req) {
    try {
        const { session, error: authError } = await requireApiSession();
        if (authError) return authError;
        if (!session || session.user.role !== 'SUPER_ADMIN') {
            return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
        }

        await connectDB();
        const schools = await User.find({ role: 'SCHOOL_ADMIN' })
            .select(
                "schoolName principalName email status schoolPhone schoolLocation province district municipality website establishedYear createdAt updatedAt educationLevels"
            )
            .sort({ createdAt: -1 })
            .lean();

        const configs = await SchoolConfig.find({ school: { $in: schools.map((school) => school._id) } })
            .select("school iemisNumber").lean();
        const iemisBySchool = new Map(configs.map((config) => [String(config.school), config.iemisNumber || ""]));
        return NextResponse.json({ schools: schools.map((school) => ({
            ...school,
            iemisNumber: iemisBySchool.get(String(school._id)) || "",
        })) }, { status: 200 });
    } catch (error) {
        return NextResponse.json({ message: 'Error fetching schools' }, { status: 500 });
    }
}
