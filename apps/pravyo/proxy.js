import { withAuth } from 'next-auth/middleware';
import { NextResponse } from 'next/server';
import { teacherRedirectForSchoolPath } from './lib/navigation/teacherAreaRoutes.js';
import { CONNECT_SCHOOL_PATH, isOpenWithoutSchool } from './lib/navigation/studentAreas.js';
import { dashboardHrefForPublicPath, isPublicPagePath } from './lib/navigation/dashboardLinks.js';

const DASHBOARD_BY_ROLE = {
    SUPER_ADMIN: '/admin/dashboard',
    SCHOOL_ADMIN: '/school/dashboard',
    TEACHER: '/teacher/dashboard',
    STUDENT: '/student/school-wall',
    PARENT: '/parent',
    ORGANIZER: '/organizer/dashboard',
};

// Parent Access Card entry points. A guardian reaches these holding a printed
// card with no session at all, so they must be publicly routable — the card's
// own credentials are the authentication (see lib/parentCredentials.js).
const PARENT_PUBLIC_PATHS = new Set([
    '/parent/login',
    '/parent/register',
    '/parent/access',
    '/parent/activate',
]);
const ORGANIZER_PUBLIC_PATHS = new Set(['/organizer/apply']);
const ORGANIZER_NEW_PASSWORD_PATH = '/organizer/new-password';
const STUDENT_PUBLIC_PATHS = new Set(['/student/login', '/student/register']);

// `/school` must not catch the public `/schools` pages (nor `/student` the
// public `/students` profiles): area checks match whole path segments.
function inArea(pathname, prefix) {
    return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

// The student pages a lifelong student (graduated / transferred out) may open:
// their journey, their published results and their account.
const LIFELONG_STUDENT_AREAS = ['/student/journey', '/student/learning/cas', '/student/account'];
function isLifelongStudentPath(pathname) {
    return LIFELONG_STUDENT_AREAS.some((area) => inArea(pathname, area));
}

// A teacher who left every school (lifelong mode) keeps their own
// record (schools, certificates, portfolio) and their account settings.
const TEACHER_JOURNEY_PATH = '/teacher/journey';
const TEACHER_OWN_AREAS = [TEACHER_JOURNEY_PATH, '/teacher/settings'];
const inTeacherOwnArea = (pathname) => TEACHER_OWN_AREAS.some((area) => inArea(pathname, area));

// Where "home" is for a token: lifelong accounts land on their journey.
function dashboardForToken(token) {
    if (token?.lifelong && token.role === 'STUDENT') return '/student/journey';
    if (token?.lifelong && token.role === 'TEACHER') return TEACHER_JOURNEY_PATH;
    return DASHBOARD_BY_ROLE[token?.role];
}

export default withAuth(
    function proxy(req) {
        const { pathname } = req.nextUrl;
        const { token } = req.nextauth;

        // Redirect authenticated users before rendering the public homepage.
        // This keeps `/` cacheable and avoids a session-backed DB lookup.
        if (pathname === '/' && token?.role && !token?.error) {
            const destination = dashboardForToken(token);
            if (destination) {
                return NextResponse.redirect(new URL(destination, req.url));
            }
        }

        // Signed-in people never see the public site: a public page reached
        // any way (typed, bookmarked, an old notification) opens the same
        // service inside their own dashboard (lib/dashboardLinks.js).
        // Certificates and /verify are documents and are not matched here.
        if (token?.role && !token?.error && isPublicPagePath(pathname)) {
            const destination = dashboardHrefForPublicPath(pathname, { role: token.role, userId: token.id });
            if (destination) {
                return NextResponse.redirect(new URL(destination, req.url));
            }
        }

        // Parent gates run FIRST. The staff gates below bounce "not my role" to
        // another staff dashboard (e.g. /admin sends non-admins to
        // /school/dashboard), which would trap a parent in a redirect toward an
        // area they can never enter. Resolving PARENT up front avoids that.
        if (token?.role === 'PARENT') {
            if (
                inArea(pathname, '/admin') ||
                inArea(pathname, '/school') ||
                inArea(pathname, '/teacher') ||
                inArea(pathname, '/student') ||
                inArea(pathname, '/people')
            ) {
                return NextResponse.redirect(new URL('/parent', req.url));
            }
        } else if (inArea(pathname, '/parent') && !PARENT_PUBLIC_PATHS.has(pathname)) {
            // Everyone else is kept out of the Parent App. Staff go to their own
            // dashboard so a mistyped URL does not look like a session failure.
            const destination = DASHBOARD_BY_ROLE[token?.role];
            if (destination) return NextResponse.redirect(new URL(destination, req.url));
            return NextResponse.redirect(new URL('/parent/login', req.url));
        }

        if (inArea(pathname, '/organizer') && !ORGANIZER_PUBLIC_PATHS.has(pathname) && token?.role !== 'ORGANIZER') {
            return NextResponse.redirect(new URL('/login', req.url));
        }
        // Until an organiser has their own password, that is the only page.
        if (inArea(pathname, '/organizer') && !ORGANIZER_PUBLIC_PATHS.has(pathname) && token?.mustChangePassword && pathname !== ORGANIZER_NEW_PASSWORD_PATH) {
            return NextResponse.redirect(new URL(ORGANIZER_NEW_PASSWORD_PATH, req.url));
        }

        // A teacher who left every school (lifelong mode) reaches only My
        // Journey; every school page sends them there.
        if (
            token?.role === 'TEACHER' &&
            token?.lifelong &&
            (inArea(pathname, '/teacher') || inArea(pathname, '/school')) &&
            !inTeacherOwnArea(pathname)
        ) {
            return NextResponse.redirect(new URL(TEACHER_JOURNEY_PATH, req.url));
        }

        // A teacher at several schools signs in without a school and must pick
        // one before any school-scoped page loads. My Profile is their own
        // record, not a school's, so it opens without a school.
        if (
            token?.role === 'TEACHER' &&
            !token?.schoolId &&
            (inArea(pathname, '/teacher') || inArea(pathname, '/school')) &&
            pathname !== '/teacher/select-school' &&
            !inTeacherOwnArea(pathname)
        ) {
            return NextResponse.redirect(new URL('/teacher/select-school', req.url));
        }

        // A student's page for everyone on Praavyo. Parents see their own
        // child in the Parent App; a student who left school sees their own.
        if (inArea(pathname, '/people') && token?.lifelong) {
            return NextResponse.redirect(new URL(dashboardForToken(token) || '/', req.url));
        }
        if (inArea(pathname, '/people') && token?.mustChangePassword && token?.role === 'ORGANIZER') {
            return NextResponse.redirect(new URL(ORGANIZER_NEW_PASSWORD_PATH, req.url));
        }

        // Protect Admin Routes
        if (inArea(pathname, '/admin') && token?.role !== 'SUPER_ADMIN') {
            return NextResponse.redirect(new URL('/school/dashboard', req.url));
        }

        // Protect School Routes (Teachers & Admins)
        if (inArea(pathname, '/school')) {
            if (token?.role !== 'SCHOOL_ADMIN' && token?.role !== 'TEACHER') {
                if (token?.role === 'SUPER_ADMIN') return NextResponse.redirect(new URL('/admin/dashboard', req.url));
                // If Student tries to access school/teacher admin area, send them to their own first screen
                if (token?.role === 'STUDENT') return NextResponse.redirect(new URL('/student/school-wall', req.url));
                return NextResponse.redirect(new URL('/login', req.url));
            }
            if (token?.role === 'SCHOOL_ADMIN' && token?.status === 'UNSUBSCRIBED' && !inArea(pathname, '/school/suspended')) {
                return NextResponse.redirect(new URL('/school/suspended', req.url));
            }
            // The /school area is the school admin's. Teachers work in their
            // own area (/teacher/dashboard, /teacher/exams/...), apart from the
            // few shared pages listed in lib/teacherAreaRoutes.js.
            if (token?.role === 'TEACHER') {
                const destination = teacherRedirectForSchoolPath(pathname);
                if (destination) return NextResponse.redirect(new URL(destination, req.url));
            }
        }

        // Protect Teacher Routes (LMS Content Creation)
        if (inArea(pathname, '/teacher')) {
            if (token?.role !== 'TEACHER' && token?.role !== 'SCHOOL_ADMIN') {
                return NextResponse.redirect(new URL('/login', req.url));
            }
            // The teacher's exam workspace is for teachers only; the school
            // enters and manages marks in its own area.
            if (inArea(pathname, '/teacher/exams') && token?.role !== 'TEACHER') {
                return NextResponse.redirect(new URL('/school/exams', req.url));
            }
        }

        // Protect Student Routes (LMS Learning)
        // Signing in and joining need no session.
        if (inArea(pathname, '/student') && !STUDENT_PUBLIC_PATHS.has(pathname)) {
            if (token?.role !== 'STUDENT') {
                // Redirect teachers/admins back to their dashboards if they try to access student area
                if (token?.role === 'TEACHER' || token?.role === 'SCHOOL_ADMIN') {
                    return NextResponse.redirect(new URL('/school/dashboard', req.url));
                }
                return NextResponse.redirect(new URL('/login', req.url));
            }
            // Lifelong mode: a student who left the school (graduated, or moved
            // outside Praavyo) reaches only their own records. Everything tied
            // to the old school's daily life sends them to My Journey.
            if (token?.lifelong && !isLifelongStudentPath(pathname)) {
                return NextResponse.redirect(new URL('/student/journey', req.url));
            }
            // No school yet: a school's own screens are not in the menu, and
            // their address offers to connect one.
            if (token?.independent && !isOpenWithoutSchool(pathname)) {
                const connect = new URL(CONNECT_SCHOOL_PATH, req.url);
                connect.searchParams.set('for', pathname);
                return NextResponse.redirect(connect);
            }
        }
    },
    {
        pages: {
            signIn: '/login',
        },
        callbacks: {
            authorized: ({ req, token }) => {
                // The public homepage and public pages remain open without a
                // session; they are matched only to redirect signed-in people.
                if (req.nextUrl.pathname === '/' || isPublicPagePath(req.nextUrl.pathname)) {
                    return true;
                }
                if (STUDENT_PUBLIC_PATHS.has(req.nextUrl.pathname)) {
                    return true;
                }
                // Guardians must be able to reach sign-in and card activation.
                if (PARENT_PUBLIC_PATHS.has(req.nextUrl.pathname)) {
                    return true;
                }
                if (ORGANIZER_PUBLIC_PATHS.has(req.nextUrl.pathname)) {
                    return true;
                }
                // Require token for all other matched routes
                return !!token;
            },
        },
    }
);

export const config = {
    matcher: [
        '/',
        // Public pages: matched only so signed-in people are sent to their
        // dashboard (keep in step with PUBLIC_PAGE_PREFIXES).
        '/events/:path*',
        '/trainings/:path*',
        '/schools/:path*',
        '/students/:path*',
        '/teachers/:path*',
        '/writings/:path*',
        '/magazines/:path*',
        '/winners',
        '/notices',
        '/search',
        '/student-voices',
        '/organisations/:path*',
        '/learn/:path*',
        '/admin/:path*',
        '/school/:path*',
        '/teacher/:path*',
        '/student/:path*',
        '/parent/:path*',
        '/organizer/:path*',
        '/people/:path*',
    ],
};
