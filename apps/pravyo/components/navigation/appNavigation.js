import { Bell as FaBell, BookOpen as FaBookOpen, Megaphone as FaBullhorn, Target as FaBullseye, CalendarDays as FaCalendarAlt, Presentation as FaChalkboardTeacher, CircleCheck as FaCheckCircle, ClipboardCheck as FaClipboardCheck, BadgeCheck as FaCertificate, Settings as FaCog, MessageSquareText as FaCommentDots, Feather as FaFeatherAlt, ArrowLeftRight as FaExchangeAlt, Globe as FaGlobe, GraduationCap as FaGraduationCap, HeartPulse as FaHeartbeat, History as FaHistory, House as FaHome, School as FaSchool, Trophy as FaTrophy, Users as FaUsers, ShieldUser as FaUserShield, LayoutGrid as FaThLarge, Inbox as FaInbox, Images, UserRound, Search as FaSearch } from "lucide-react";
import { isOpenWithoutSchool } from "../../lib/navigation/studentAreas.js";

export const PUBLIC_NAV_LINKS = [
  { label: "Home", href: "/", key: "home", icon: FaHome },
  { label: "Schools", href: "/schools", key: "schools", icon: FaSchool },
  { label: "Events", href: "/events", key: "events", icon: FaCalendarAlt },
  { label: "Trainings", href: "/trainings", key: "trainings", icon: FaChalkboardTeacher },
  { label: "Winners", href: "/winners", key: "winners", icon: FaTrophy },
];

export const ADMIN_NAV_LINKS = [
  { name: "Approvals", href: "/admin/dashboard?tab=approvals", icon: FaCheckCircle },
  { name: "Schools", href: "/admin/dashboard?tab=schools", icon: FaSchool },
  { name: "Independent Students", href: "/admin/independent-students", icon: UserRound },
  { name: "Activity & Sign-ins", href: "/admin/activity", icon: FaHistory },
  { name: "Talent Organisers", href: "/admin/talent-organizers", icon: FaSearch },
  { name: "Platform Events", href: "/admin/dashboard?tab=events", icon: FaCalendarAlt },
  { name: "Notices", href: "/admin/dashboard?tab=notices", icon: FaBullhorn },
  { name: "School Spotlight", href: "/admin/dashboard?tab=spotlight", icon: FaBullseye },
  { name: "Theme Library", href: "/admin/theme-library", icon: FaBookOpen },
  { name: "Diagnostics", href: "/admin/diagnostics", icon: FaHeartbeat },
  { name: "Feedback", href: "/admin/feedback", icon: FaCommentDots },
  { name: "Settings", href: "/admin/settings", icon: FaCog },
];

export const SCHOOL_NAV_LINKS = [
  { name: "Home", href: "/school/dashboard", icon: FaHome },
  { name: "Students", href: "/school/dashboard?tab=students", icon: FaUsers },
  { name: "Manage Sections", href: "/school/dashboard?tab=sections", icon: FaThLarge },
  { name: "Manage Subjects", href: "/school/dashboard?tab=subjects", icon: FaBookOpen },
  { name: "Student Transfer", href: "/school/dashboard?tab=student-transfers", icon: FaExchangeAlt },
  // Exams: a chooser between CAS (Grades 1–5, theme assessment) and the
  // Internal Exam (Grades 1–10, marks). Each opens a full-screen workspace
  // that REPLACES the Pravyo chrome, with a "Back to Pravyo" link to return.
  { name: "Exams", href: "/school/exams", icon: FaClipboardCheck },
  // Guardian access to the Parent App is authorised here — see §19/§27 in
  // docs/PARENT_APP.md. Its own page rather than a dashboard tab, because
  // safeguarding decisions deserve a stable URL an admin can be sent to.
  { name: "Parents & Guardians", href: "/school/guardians", icon: FaUserShield },
  // The staff side of parent messaging. Without it parents can write and
  // nobody reads, which is worse than having no messaging at all.
  { name: "Parent Messages", href: "/school/messages", icon: FaCommentDots },
  // Questions from visitors on the school's public page (not signed in).
  { name: "Inquiries", href: "/school/dashboard?tab=inquiries", icon: FaInbox },
  { name: "Teachers", href: "/school/dashboard?tab=teachers", icon: FaChalkboardTeacher },
  { name: "Talent Discovery", href: "/school/dashboard?tab=talent-discovery", icon: FaSearch },
  { name: "School Events", href: "/school/dashboard?tab=school-events", icon: FaCalendarAlt },
  { name: "Platform Events", href: "/school/dashboard?tab=platform-events", icon: FaGlobe },
  // Every notice in one place: to students, teachers and/or parents (grades
  // or chosen families), event notices, and notices received from Praavyo.
  { name: "Notices", href: "/school/dashboard?tab=notices", icon: FaBell },
  { name: "Publishing Desk", href: "/school/dashboard?tab=magazine", icon: FaBookOpen },
  // Photo albums; public ones appear in the school website's Gallery.
  { name: "Gallery", href: "/school/dashboard?tab=gallery", icon: Images },
  { name: "Certificates", href: "/school/certificates", icon: FaCertificate },
  { name: "Public Profile", href: "/school/dashboard?tab=showcase", icon: FaSchool },
  { name: "Feedback", href: "/school/dashboard?tab=feedback", icon: FaCommentDots },
  { name: "Settings", href: "/school/dashboard?tab=settings", icon: FaCog },
  { name: "History", href: "/school/dashboard?tab=history", icon: FaHistory },
];

// One workspace, split into tabs. NAV_LAYOUT below picks the phone tabs.
export const TEACHER_NAV_LINKS = [
  { name: "Home", href: "/teacher/dashboard", icon: FaHome },
  // Exams: a chooser between CAS and the Internal Exam, as on the school
  // dashboard. Each opens the teacher's exam workspace (/teacher/exams/...).
  { name: "Exams", href: "/teacher/dashboard?tab=exams", icon: FaClipboardCheck },
  { name: "Students", href: "/teacher/dashboard?tab=students", icon: FaUsers },
  { name: "Events", href: "/teacher/dashboard?tab=events", icon: FaCalendarAlt },
  // School notices for teachers, events of their grades, class alerts.
  { name: "Notices", href: "/teacher/notices", icon: FaBell },
  // Class teachers manage their grade's Free Writing (others see why not).
  { name: "Publishing Desk", href: "/teacher/dashboard?tab=publishing", icon: FaBookOpen },
  // The current school's School Wall, the same posts its students read.
  { name: "School Wall", href: "/teacher/school-wall", icon: FaSchool },
  // The final school magazine, readable by every active teacher.
  { name: "School Magazine", href: "/teacher/magazine", icon: FaBookOpen },
  // Feedback to the current school; it lands in the school's Feedback inbox.
  { name: "Feedback", href: "/teacher/feedback", icon: FaCommentDots },
  // Students' portfolio entries waiting for this teacher to confirm.
  { name: "Verifications", href: "/teacher/verifications", icon: FaCertificate },
  // The teacher's own record across every school: schools, certificates.
  { name: "My Journey", href: "/teacher/journey", icon: FaGraduationCap },
  { name: "My Profile", href: "/teacher/dashboard?tab=profile", icon: UserRound },
];

// Lifelong mode: a teacher who left every school keeps only My Journey
// (TEACHER_JOURNEY_PATH in proxy.js), which also holds their profile.
export const LIFELONG_TEACHER_NAV_LINKS = TEACHER_NAV_LINKS.filter((link) => link.href === "/teacher/journey");

export const STUDENT_NAV_LINKS = [
  { name: "My Result", href: "/student/learning/cas", icon: FaClipboardCheck },
  { name: "Home", href: "/student/dashboard", icon: FaHome },
  { name: "Events", href: "/student/events", icon: FaCalendarAlt },
  { name: "Notices", href: "/student/notices", icon: FaBell },
  { name: "My Writing", href: "/student/writing", icon: FaFeatherAlt },
  { name: "My Profile", href: "/student/journey", icon: UserRound },
  // One item, two tabs. `also`: the second screen this item stands for.
  { name: "Wall & Magazine", href: "/student/school-wall", also: "/student/magazine", icon: FaSchool },
  { name: "Feedback", href: "/student/feedback", icon: FaCommentDots },
  // Personal info, My school, Security, Notifications.
  { name: "Settings", href: "/student/account", icon: FaCog },
];

export const ORGANIZER_NAV_LINKS = [
  { name: "Talent & opportunities", href: "/organizer/talent-discovery", icon: FaSearch },
  { name: "Events", href: "/organizer/events", icon: FaCalendarAlt },
  { name: "Trainings", href: "/organizer/trainings", icon: FaGraduationCap },
  { name: "Settings", href: "/organizer/settings", icon: FaCog },
];

// Lifelong mode: a student who left the school (graduated, or moved outside
// Praavyo) keeps only their own records. Matches LIFELONG_STUDENT_AREAS in
// proxy.js.
export const LIFELONG_STUDENT_NAV_LINKS = STUDENT_NAV_LINKS.filter((link) =>
  ["/student/journey", "/student/learning/cas", "/student/account"].includes(link.href)
);

// A student with no school connected yet: the same menu without the school's
// own screens (owner, 2026-12-23: hidden, not locked). They appear once a
// school connects.
export const INDEPENDENT_STUDENT_NAV_LINKS = STUDENT_NAV_LINKS.filter((link) => isOpenWithoutSchool(link.href));

/**
 * How each role's links are laid out.
 *
 * `tabs`: the four daily screens in the phone tab bar, as [name, label];
 * everything is under "More" (and in the desktop side menu), in `groups`.
 * A link missing from `groups` still shows, under "Other".
 */
const NAV_LAYOUT = {
  SUPER_ADMIN: {
    tabs: [["Approvals"], ["Schools"], ["Platform Events", "Events"], ["Notices"]],
    groups: [
      ["Schools", ["Approvals", "Schools", "Independent Students", "School Spotlight", "Activity & Sign-ins"]],
      ["Programmes", ["Platform Events", "Talent Organisers", "Notices", "Theme Library"]],
      ["Platform", ["Feedback", "Diagnostics", "Settings"]],
    ],
  },
  SCHOOL_ADMIN: {
    tabs: [["Home"], ["Students"], ["Exams"], ["Notices"]],
    groups: [
      ["Every day", ["Home", "Students", "Exams", "Notices", "Parent Messages", "Inquiries"]],
      ["People", ["Teachers", "Parents & Guardians", "Student Transfer", "Talent Discovery"]],
      ["Activities", ["School Events", "Platform Events", "Certificates", "Publishing Desk", "Gallery"]],
      ["School", ["Manage Sections", "Manage Subjects", "Public Profile", "Feedback", "Settings", "History"]],
    ],
  },
  TEACHER: {
    tabs: [["Home"], ["Exams"], ["Students"], ["Notices"]],
    groups: [
      ["Teaching", ["Home", "Exams", "Students", "Notices", "Events", "Publishing Desk"]],
      ["School", ["School Wall", "School Magazine", "Feedback"]],
      ["Me", ["Verifications", "My Journey", "My Profile"]],
    ],
  },
  STUDENT: {
    tabs: [["Home"], ["My Result", "Result"], ["My Writing", "Writing"], ["Notices"]],
    groups: [
      ["My work", ["Home", "My Result", "My Writing", "My Profile"]],
      ["School", ["Notices", "Events", "Wall & Magazine"]],
      ["Help", ["Feedback", "Settings"]],
    ],
  },
  ORGANIZER: { tabs: [["Events"], ["Trainings"], ["Talent & opportunities", "Talent"], ["Settings"]], groups: [] },
};

/** The links for the phone tab bar, each with a short `tab` label. */
export function getTabLinks(role, links = []) {
  const wanted = (NAV_LAYOUT[role]?.tabs || [])
    .map(([name, tab]) => ({ link: links.find((item) => item.name === name), tab: tab || name }))
    .filter((item) => item.link)
    .map((item) => ({ ...item.link, tab: item.tab }));
  // Reduced menus (left the school, account not open yet) are short enough to
  // show whole.
  if (wanted.length < 3) return links.slice(0, 4);
  // A tab this person does not have (no school, so no result) gives its place
  // to the next screen in their menu.
  const spare = links.filter((link) => !wanted.some((item) => item.href === link.href));
  return [...wanted, ...spare.slice(0, NAV_LAYOUT[role].tabs.length - wanted.length)];
}

/** The full menu in sections. No link is ever dropped. */
export function groupNavLinks(role, links = []) {
  const groups = (NAV_LAYOUT[role]?.groups || []).map(([title, names]) => ({
    title,
    links: names.map((name) => links.find((link) => link.name === name)).filter(Boolean),
  }));
  const placed = new Set(groups.flatMap((group) => group.links));
  const rest = links.filter((link) => !placed.has(link));
  return [...groups, { title: placed.size ? "Other" : null, links: rest }].filter((group) => group.links.length > 0);
}

/** Which work indicator (useWorkIndicators) each screen's badge shows. */
export const HREF_INDICATOR_KEYS = {
  "/admin/dashboard?tab=approvals": "admin.approvals",
  "/admin/dashboard?tab=events": "admin.events",
  "/admin/feedback": "admin.feedback",
  "/admin/independent-students": "admin.independentStudents",
  "/admin/dashboard?tab=spotlight": "admin.spotlight",
  "/school/dashboard?tab=student-transfers": "school.studentTransfers",
  "/school/dashboard?tab=school-events": "school.schoolEvents",
  "/school/dashboard?tab=platform-events": "school.platformEvents",
  // Notices: the badge counts unread notices in its Received section.
  "/school/dashboard?tab=notices": "school.receivedNotices",
  "/school/dashboard?tab=magazine": "school.magazine",
  "/school/dashboard?tab=inquiries": "school.inquiries",
  "/student/events": "student.events",
  "/student/notices": "student.notices",
  "/student/school-wall": "student.schoolWall",
  "/student/magazine": "student.schoolMagazine",
};

export function getRoleNavigationLinks(role, { lifelong = false, independent = false } = {}) {
  if (role === "STUDENT" && independent) return INDEPENDENT_STUDENT_NAV_LINKS;
  if (role === "STUDENT" && lifelong) return LIFELONG_STUDENT_NAV_LINKS;
  if (role === "TEACHER" && lifelong) return LIFELONG_TEACHER_NAV_LINKS;
  if (role === "SUPER_ADMIN") return ADMIN_NAV_LINKS;
  if (role === "SCHOOL_ADMIN") return SCHOOL_NAV_LINKS;
  if (role === "TEACHER") return TEACHER_NAV_LINKS;
  if (role === "STUDENT") return STUDENT_NAV_LINKS;
  if (role === "ORGANIZER") return ORGANIZER_NAV_LINKS;
  return [];
}

/**
 * Whether a navigation link is the current page. Exact match on path plus
 * `?tab=`, or any nested route under a plain (tab-less) link.
 */
export function isNavLinkActive(link, pathname, currentTab) {
  // The admin dashboard opens on Approvals when the address names no tab.
  const tab = currentTab || (pathname === "/admin/dashboard" ? "approvals" : "");
  const currentHref = (pathname || "") + (tab ? `?tab=${tab}` : "");
  const isNestedActive = !link.href.includes("?") && Boolean(pathname?.startsWith(`${link.href}/`));
  // The second screen of a two-tab item.
  const isAlsoActive = Boolean(link.also) && (pathname === link.also || Boolean(pathname?.startsWith(`${link.also}/`)));
  return link.href === currentHref || isNestedActive || isAlsoActive;
}
