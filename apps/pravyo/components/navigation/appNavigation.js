import { Bell as FaBell, BookOpen as FaBookOpen, BookOpenText, CalendarCheck, Megaphone as FaBullhorn, Target as FaBullseye, CalendarDays as FaCalendarAlt, Presentation as FaChalkboardTeacher, CircleCheck as FaCheckCircle, ClipboardCheck as FaClipboardCheck, BadgeCheck as FaCertificate, Settings as FaCog, Star, MessageSquareText as FaCommentDots, MessageCircle, Feather as FaFeatherAlt, GraduationCap as FaGraduationCap, HeartPulse as FaHeartbeat, History as FaHistory, ChartColumn, Globe, House as FaHome, Newspaper, School as FaSchool, Trophy as FaTrophy, Users as FaUsers, ShieldUser as FaUserShield, Inbox as FaInbox, Lightbulb, UserRound, UsersRound, Search as FaSearch, TriangleAlert } from "lucide-react";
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
  {
    name: "Independent Students", href: "/admin/independent-students", icon: UserRound,
    tabs: [["Students", "/admin/independent-students"], ["Schools to approach", "/admin/independent-students?tab=schools"]],
  },
  {
    name: "Activity & Sign-ins", href: "/admin/activity", icon: FaHistory,
    // Drawn by lib/admin/tracking.js, by the same `tab`.
    tabs: [["Activity", "/admin/activity"], ["Sign-ins", "/admin/activity?tab=sign-ins"], ["Last seen", "/admin/activity?tab=last-seen"]],
  },
  {
    name: "Updates", href: "/admin/updates", icon: ChartColumn,
    // The periods of lib/shared/periods.js, by the same `tab`.
    tabs: [["Daily", "/admin/updates"], ["Weekly", "/admin/updates?tab=week"], ["Monthly", "/admin/updates?tab=month"], ["Yearly", "/admin/updates?tab=year"]],
  },
  {
    name: "Google Search", href: "/admin/google-search", icon: Globe,
    // lib/googleSearch/ranges.js, by the same `tab`.
    tabs: [["Overview", "/admin/google-search"], ["Performance", "/admin/google-search?tab=performance"], ["Pages", "/admin/google-search?tab=pages"], ["Audit", "/admin/google-search?tab=audit"]],
  },
  { name: "Talent Organisers", href: "/admin/talent-organizers", icon: FaSearch },
  { name: "Platform Events", href: "/admin/dashboard?tab=events", icon: FaCalendarAlt },
  { name: "Free Training", href: "/admin/free-training", icon: FaCalendarAlt },
  { name: "Notices", href: "/admin/dashboard?tab=notices", icon: FaBullhorn },
  { name: "School Spotlight", href: "/admin/dashboard?tab=spotlight", icon: FaBullseye },
  { name: "Star Students", href: "/admin/dashboard?tab=stars", icon: Star },
  { name: "Praavyo Desk", href: "/admin/dashboard?tab=desk", icon: Newspaper, tabs: [["Posts", "/admin/dashboard?tab=desk"], ["Khoj", "/admin/khoj"]] },
  { name: "Theme Library", href: "/admin/theme-library", icon: FaBookOpen },
  { name: "Fault Report", href: "/admin/faults", icon: TriangleAlert },
  { name: "Diagnostics", href: "/admin/diagnostics", icon: FaHeartbeat },
  { name: "Feedback", href: "/admin/feedback", icon: FaCommentDots },
  { name: "Settings", href: "/admin/settings", icon: FaCog },
];

/**
 * `tabs`: the screens one menu item stands for, as [label, href]. The item
 * opens the first; ScreenTabs draws the row above each of them, and the badge
 * adds them up. `also`: screens opened from an item that have no tab.
 * `except`: a screen below its address that is a menu item of its own.
 */
export const SCHOOL_NAV_LINKS = [
  { name: "Home", href: "/school/dashboard", also: ["/school/dashboard?tab=report"], icon: FaHome },
  {
    name: "Students", href: "/school/dashboard?tab=students", icon: FaUsers,
    tabs: [["List", "/school/dashboard?tab=students"], ["Transfers", "/school/dashboard?tab=student-transfers"]],
    also: ["/school/dashboard?tab=register-student", "/school/register-student", "/school/student-photos"],
  },
  // What the class teachers save every day; the school reads it here.
  {
    name: "Attendance", href: "/school/attendance", icon: CalendarCheck,
    tabs: [["Day", "/school/attendance"], ["Month report", "/school/attendance/month"]],
  },
  // Exams: a chooser between CAS (Grades 1–5, theme assessment) and the
  // Internal Exam (Grades 1–10, marks). Each opens a full-screen workspace
  // that REPLACES the Pravyo chrome, with a "Back to Pravyo" link to return.
  { name: "Exams", href: "/school/exams", icon: FaClipboardCheck },
  // Every notice in one place: to students, teachers and/or parents (grades
  // or chosen families), event notices, and notices received from Praavyo.
  { name: "Notices", href: "/school/dashboard?tab=notices", also: ["/school/notices", "/school/desk"], icon: FaBell },
  // What people write to the school: parents, absence notes, visitors on its public page
  // (not signed in), and feedback from students, parents and teachers.
  {
    name: "Inbox", href: "/school/messages", icon: FaInbox,
    tabs: [["Messages", "/school/messages"], ["Absences", "/school/dashboard?tab=absence-notes"], ["Reports", "/school/dashboard?tab=student-messages"], ["Inquiries", "/school/dashboard?tab=inquiries"], ["Feedback", "/school/dashboard?tab=feedback"]],
  },
  { name: "Teachers", href: "/school/dashboard?tab=teachers", also: ["/school/dashboard?tab=register-teacher"], icon: FaChalkboardTeacher },
  // Guardian access to the Parent App is authorised here — see §19/§27 in
  // docs/PARENT_APP.md. Its own page rather than a dashboard tab, because
  // safeguarding decisions deserve a stable URL an admin can be sent to.
  { name: "Parents & Guardians", href: "/school/guardians", icon: FaUserShield },
  { name: "Talent", href: "/school/dashboard?tab=talent-discovery", icon: FaSearch },
  {
    name: "Events", href: "/school/dashboard?tab=school-events", icon: FaCalendarAlt,
    tabs: [
      ["School events", "/school/dashboard?tab=school-events"],
      ["Programs", "/school/dashboard?tab=school-events&section=programs"],
      ["Praavyo events", "/school/dashboard?tab=platform-events"],
      ["Trainings", "/school/dashboard?tab=platform-events&section=trainings"],
    ],
  },
  { name: "Certificates", href: "/school/certificates", icon: FaCertificate },
  { name: "Publishing Desk", href: "/school/dashboard?tab=magazine", icon: FaBookOpen },
  // What visitors see: the public page, and the photo albums on it.
  {
    name: "School Profile", href: "/school/dashboard?tab=showcase", icon: FaSchool,
    tabs: [["Public page", "/school/dashboard?tab=showcase"], ["Gallery", "/school/dashboard?tab=gallery"]],
  },
  {
    name: "Settings", href: "/school/dashboard?tab=settings", icon: FaCog,
    tabs: [
      ["School details", "/school/dashboard?tab=settings"],
      ["Academic Setup", "/school/dashboard?tab=settings&section=academic"],
      ["Sections", "/school/dashboard?tab=sections"],
      ["Subjects", "/school/dashboard?tab=subjects"],
      // Opens or closes the admission season (public page and connected website).
      ["Admission", "/school/dashboard?tab=settings&section=admission"],
      ["Website", "/school/dashboard?tab=settings&section=website"],
      ["Security", "/school/dashboard?tab=settings&section=security"],
      ["Notifications", "/school/dashboard?tab=settings&section=permissions"],
      ["History", "/school/dashboard?tab=history"],
    ],
  },
];

// One workspace, split into tabs. NAV_LAYOUT below picks the phone tabs.
export const TEACHER_NAV_LINKS = [
  { name: "Home", href: "/teacher/dashboard", icon: FaHome },
  // Exams: a chooser between CAS and the Internal Exam, as on the school
  // dashboard. Each opens the teacher's exam workspace (/teacher/exams/...).
  { name: "Exams", href: "/teacher/dashboard?tab=exams", icon: FaClipboardCheck },
  { name: "Attendance", href: "/teacher/attendance", icon: FaClipboardCheck },
  {
    name: "Students", href: "/teacher/dashboard?tab=students", icon: FaUsers,
    // Verifications: portfolio entries waiting for this teacher to confirm.
    tabs: [["My students", "/teacher/dashboard?tab=students"], ["Verifications", "/teacher/verifications"]],
  },
  { name: "Events", href: "/teacher/dashboard?tab=events", icon: FaCalendarAlt },
  // School notices for teachers, events of their grades, class alerts.
  { name: "Notices", href: "/teacher/notices", icon: FaBell },
  // Class teachers manage their grade's Free Writing (others see why not).
  { name: "Publishing Desk", href: "/teacher/dashboard?tab=publishing", icon: FaBookOpen },
  // The current school's writing, the same its students read.
  {
    name: "Wall & Magazine", href: "/teacher/school-wall", icon: FaSchool,
    tabs: [["School Wall", "/teacher/school-wall"], ["Magazine", "/teacher/magazine"]],
  },
  // Feedback to the current school; it lands in the school's Feedback inbox.
  { name: "Feedback", href: "/teacher/feedback", icon: FaCommentDots },
  // The teacher's own record across every school, and how others see it.
  { name: "My Profile", href: "/teacher/journey", icon: UserRound },
  // Personal info, Security, Notifications.
  { name: "Settings", href: "/teacher/settings", icon: FaCog },
];

// Lifelong mode: a teacher who left every school keeps their own
// record and account (TEACHER_OWN_AREAS in proxy.js).
export const LIFELONG_TEACHER_NAV_LINKS = TEACHER_NAV_LINKS.filter((link) =>
  ["/teacher/journey", "/teacher/settings"].includes(link.href)
);

export const STUDENT_NAV_LINKS = [
  { name: "Wall", href: "/student/school-wall", icon: Newspaper },
  // Old words of Nepal, saved by students. In the tab bar since 2026-12-28 (owner), in Learn's place.
  { name: "Praavyo Khoj", href: "/student/khoj", icon: BookOpenText },
  // Praavyo Desk's lessons: short films that ask questions.
  { name: "Learn with video", href: "/student/learn", icon: Lightbulb },
  { name: "Events", href: "/student/events", icon: FaCalendarAlt },
  {
    // Everything the school does, in one place (owner, 2027-01-01).
    name: "My School", href: "/student/my-school", icon: FaSchool,
    // Each result has its own address and keeps the tabs above it. A third
    // address in a tab is a page reached from it: progress, from the results.
    tabs: [["Today", "/student/my-school"], ["Notices", "/student/notices"], ["Results", "/student/learning/cas", "/student/learning/progress"], ["Attendance", "/student/attendance"], ["Events", "/student/school-events"]],
    keepTabs: true, also: ["/student/learning/progress"],
  },
  // Text messages between classmates (owner, 2027-01-01). On a phone the sign beside the bell, on a laptop the corner (MessagesDock.js).
  { name: "Messages", href: "/student/messages", icon: MessageCircle },
  { name: "My Profile", href: "/student/journey", except: ["/student/journey/certificates"], icon: UserRound },
  { name: "My Writing", href: "/student/writing", icon: FaFeatherAlt },
  { name: "Certificates", href: "/student/journey/certificates", icon: FaCertificate },
  { name: "Magazine", href: "/student/magazine", icon: FaBookOpen },
  // On a laptop it is the box in the top bar.
  { name: "Search", href: "/student/search", icon: FaSearch },
  { name: "Write to my school", href: "/student/feedback", icon: FaCommentDots },
  // Personal info, My school, Security, Notifications.
  { name: "Settings", href: "/student/account", icon: FaCog },
];

export const ORGANIZER_NAV_LINKS = [
  { name: "Home", href: "/organizer/dashboard", icon: FaHome },
  {
    name: "Talent & opportunities",
    href: "/organizer/talent-discovery",
    icon: FaSearch,
    tabs: [["Find talent", "/organizer/talent-discovery"], ["Invitations", "/organizer/talent-discovery?tab=invitations"], ["Opportunities", "/organizer/talent-discovery?tab=opportunities"]],
  },
  { name: "Events", href: "/organizer/events", icon: FaCalendarAlt },
  { name: "Trainings", href: "/organizer/trainings", icon: FaGraduationCap },
  // Research topics for Khoj; Praavyo reads each one first.
  { name: "Research", href: "/organizer/research", icon: BookOpenText },
  // What schools read about the organisation, and where it is edited.
  { name: "My Profile", href: "/organizer/profile", icon: UserRound },
  { name: "Settings", href: "/organizer/settings", icon: FaCog },
];

// Up to Grade 5 there are no messages between students.
export const YOUNG_STUDENT_NAV_LINKS = STUDENT_NAV_LINKS.filter((link) => link.href !== "/student/messages");

// Lifelong mode: a student who left the school (graduated, or moved outside
// Praavyo) keeps only their own records. Matches LIFELONG_STUDENT_AREAS in
// proxy.js.
export const LIFELONG_STUDENT_NAV_LINKS = [
  STUDENT_NAV_LINKS.find((link) => link.href === "/student/journey"),
  { name: "My Results", href: "/student/learning/cas", icon: FaClipboardCheck },
  ...STUDENT_NAV_LINKS.filter((link) => ["/student/journey/certificates", "/student/account"].includes(link.href)),
];

// Followers, following and finding people, in one place (owner, 2027-01-02).
const CONNECTIONS = {
  name: "Connections", href: "/student/connections", icon: UsersRound,
  tabs: [["New", "/student/connections"], ["Followers", "/student/connections?tab=followers"], ["Following", "/student/connections?tab=following"], ["Find", "/student/connections?tab=find"]],
};

// A student with no school connected yet: the same menu without the school's
// own screens (owner, 2026-12-23: hidden, not locked). They appear once a
// school connects. Notices, a tab of My School, stands by itself here.
export const INDEPENDENT_STUDENT_NAV_LINKS = STUDENT_NAV_LINKS
  .flatMap((link) => (link.name === "My School" ? [CONNECTIONS, { name: "Notices", href: "/student/notices", icon: FaBell }] : [link]))
  // Search is the tab "Find" of Connections.
  .filter((link) => isOpenWithoutSchool(link.href) && link.name !== "Search");
const YOUNG_INDEPENDENT_NAV_LINKS = INDEPENDENT_STUDENT_NAV_LINKS.filter((link) => link.href !== "/student/messages");

/**
 * How each role's links are laid out.
 *
 * `tabs`: the four daily screens in the phone tab bar, as [name, label];
 * everything is under "More" (and in the desktop side menu), in `groups`. A
 * third name (and a fourth) takes the place of a screen this person does not have.
 * `top`: the row in the top bar, for the role with no side menu.
 * A link missing from `groups` still shows, under "Other".
 */
const NAV_LAYOUT = {
  SUPER_ADMIN: {
    tabs: [["Approvals"], ["Schools"], ["Platform Events", "Events"], ["Notices"]],
    groups: [
      ["Schools", ["Approvals", "Schools", "Independent Students", "School Spotlight", "Star Students", "Activity & Sign-ins"]],
      ["Programmes", ["Platform Events", "Free Training", "Talent Organisers", "Notices", "Praavyo Desk", "Theme Library"]],
      ["Platform", ["Updates", "Google Search", "Feedback", "Fault Report", "Diagnostics", "Settings"]],
    ],
  },
  SCHOOL_ADMIN: {
    tabs: [["Home"], ["Students"], ["Exams"], ["Notices"]],
    groups: [
      ["Every day", ["Home", "Students", "Attendance", "Exams", "Notices", "Inbox"]],
      ["People", ["Teachers", "Parents & Guardians", "Talent"]],
      ["Activities", ["Events", "Certificates", "Publishing Desk"]],
      ["School", ["School Profile", "Settings"]],
    ],
  },
  TEACHER: {
    tabs: [["Home"], ["Exams"], ["Students"], ["Notices"]],
    groups: [
      ["Teaching", ["Home", "Attendance", "Exams", "Students", "Notices", "Events", "Publishing Desk"]],
      ["School", ["Wall & Magazine", "Feedback"]],
      ["Me", ["My Profile", "Settings"]],
    ],
  },
  STUDENT: {
    tabs: [["Wall"], ["Praavyo Khoj", "Khoj"], ["My School", "", "Connections", "Events"], ["My Profile"]],
    top: [["Wall"], ["Praavyo Khoj", "Khoj"], ["Learn with video", "Learn"], ["Events"], ["My School", "", "Connections"], ["My Results", "Results"]],
    groups: [
      ["Read and learn", ["Search", "Wall", "Praavyo Khoj", "Learn with video", "Magazine", "Events"]],
      ["Me", ["My Profile", "My School", "Connections", "Messages", "My Results", "My Writing", "Certificates", "Notices"]],
      ["Help", ["Write to my school", "Settings"]],
    ],
  },
  ORGANIZER: {
    tabs: [["Home"], ["Events"], ["Trainings"], ["Talent & opportunities", "Talent"]],
    groups: [
      ["Our work", ["Home", "Events", "Trainings", "Research", "Talent & opportunities"]],
      ["Us", ["My Profile", "Settings"]],
    ],
  },
};

/** The links of these names, in this order, each with its short `tab` label. */
function named(names = [], links) {
  return names.flatMap(([name, tab, ...instead]) => {
    const link = [name, ...instead].map((one) => links.find((item) => item.name === one)).find(Boolean);
    return link ? [{ ...link, tab: link.name === name ? tab || name : link.name }] : [];
  });
}

/** The row in the top bar, and what stays behind its "More". My Profile has a place of its own, "Me". */
export function getTopLinks(role, links = []) {
  const shown = named(NAV_LAYOUT[role]?.top, links);
  const placed = new Set([...shown.map((link) => link.href), "/student/journey"]);
  return { shown, more: links.filter((link) => !placed.has(link.href)) };
}

/** The links for the phone tab bar, each with a short `tab` label. */
export function getTabLinks(role, links = []) {
  const wanted = named(NAV_LAYOUT[role]?.tabs, links);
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
  "/admin/talent-organizers": "admin.organizerApplications",
  "/school/dashboard?tab=student-transfers": "school.studentTransfers",
  "/school/dashboard?tab=school-events": "school.schoolEvents",
  "/school/dashboard?tab=platform-events": "school.platformEvents",
  // Notices: the badge counts unread notices in its Received section.
  "/school/dashboard?tab=notices": "school.receivedNotices",
  "/school/dashboard?tab=magazine": "school.magazine",
  "/school/dashboard?tab=inquiries": "school.inquiries",
  "/school/messages": "school.parentMessages",
  "/school/dashboard?tab=absence-notes": "school.absenceNotes",
  "/school/dashboard?tab=student-messages": "school.studentMessages",
  "/student/messages": "student.messages",
  "/student/connections": "student.connections",
  "/organizer/events": "organizer.events",
  "/organizer/trainings": "organizer.trainings",
  "/organizer/talent-discovery?tab=invitations": "organizer.acceptedStudents",
  "/organizer/talent-discovery?tab=opportunities": "organizer.opportunitiesReturned",
  "/student/events": "student.events",
  "/student/notices": "student.notices",
  "/student/school-wall": "student.schoolWall",
  "/student/magazine": "student.schoolMagazine",
};

export function getRoleNavigationLinks(role, { lifelong = false, independent = false, messages = true } = {}) {
  if (role === "STUDENT" && independent) return messages ? INDEPENDENT_STUDENT_NAV_LINKS : YOUNG_INDEPENDENT_NAV_LINKS;
  if (role === "STUDENT" && lifelong) return LIFELONG_STUDENT_NAV_LINKS;
  if (role === "TEACHER" && lifelong) return LIFELONG_TEACHER_NAV_LINKS;
  if (role === "SUPER_ADMIN") return ADMIN_NAV_LINKS;
  if (role === "SCHOOL_ADMIN") return SCHOOL_NAV_LINKS;
  if (role === "TEACHER") return TEACHER_NAV_LINKS;
  if (role === "STUDENT") return messages ? STUDENT_NAV_LINKS : YOUNG_STUDENT_NAV_LINKS;
  if (role === "ORGANIZER") return ORGANIZER_NAV_LINKS;
  return [];
}

/** The address a tab or menu item is compared with: path plus `?tab=`. */
export function currentScreen(pathname, currentTab) {
  // The admin dashboard opens on Approvals when the address names no tab.
  const tab = currentTab || (pathname === "/admin/dashboard" ? "approvals" : "");
  return (pathname || "") + (tab ? `?tab=${tab}` : "");
}

/** Every screen a menu item stands for. */
export function linkHrefs(link) {
  return [...(link.tabs ? link.tabs.map(([, href]) => href) : [link.href]), ...(link.also || [])];
}

/** A menu item's own screen, or any tab of its row: not a page deeper inside it. */
export function isOwnScreen(link, pathname, currentTab) {
  const current = currentScreen(pathname, currentTab);
  const own = link.tabs ? link.tabs.map(([, href]) => href) : [link.href];
  return own.some((href) => href === current || (!href.endsWith("/dashboard") && pathname === href));
}

/** The badge of a menu item: what is waiting on all its screens together. */
export function linkIndicator(link, getIndicator) {
  const waiting = linkHrefs(link)
    .map((href) => HREF_INDICATOR_KEYS[href])
    .filter(Boolean)
    .map((key) => getIndicator(key))
    .filter((indicator) => indicator?.count > 0);
  if (waiting.length < 2) return waiting[0];
  const count = waiting.reduce((sum, indicator) => sum + indicator.count, 0);
  return { count, tone: waiting.some((indicator) => indicator.tone === "action") ? "action" : "new", label: `${count} waiting` };
}

/**
 * Whether a navigation link is the current page. Exact match on path plus
 * `?tab=`, or any nested route under a plain (tab-less) address.
 */
export function isNavLinkActive(link, pathname, currentTab) {
  if (link.except?.includes(pathname)) return false;
  const current = currentScreen(pathname, currentTab);
  return linkHrefs(link).some((href) => href === current
    // Outside the dashboards `?tab=` is only a part of the same screen.
    || (!href.endsWith("/dashboard") && pathname === href)
    || (!href.includes("?") && Boolean(pathname?.startsWith(`${href}/`))));
}
