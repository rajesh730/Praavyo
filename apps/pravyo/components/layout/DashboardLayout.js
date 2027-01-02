'use client';

import Sidebar from './Sidebar';
import { useSession } from 'next-auth/react';
import { signOutAndForgetDevice } from '@pravyo/ui/signOutDevice';
import FreeTrainingNotice from '@/components/freeTraining/FreeTrainingNotice';
import InstallPopup from '@/components/pwa/InstallPopup';
import DevicePushBanner from '@/components/notifications/DevicePushBanner';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import PravyoLogo from '@/components/brand/PravyoLogo';
import IemisReminder from '@/components/school/IemisReminder';
import AppTabBar from '@/components/navigation/AppTabBar';
import ScreenTabs from '@/components/navigation/ScreenTabs';
import ScreenHead from '@/components/student/ScreenHead';
import MessagesDock from '@/components/chat/MessagesDock';
import StudentTopNav, { MessagesSign, TopSearch } from '@/components/navigation/StudentTopNav';
import { MESSAGES_PATH } from '@/lib/chat/chatRules';
import InstallAppButton from '@pravyo/ui/installApp';
import SchoolNotificationCenter from '@/components/school/SchoolNotificationCenter';
import StudentNotificationCenter from '@/components/student/StudentNotificationCenter';
import OrganizerNotificationCenter from '@/components/organizer/OrganizerNotificationCenter';
import TeacherNotificationCenter from '@/components/teacher/TeacherNotificationCenter';
import { getRoleNavigationLinks, getTabLinks, isNavLinkActive, isOwnScreen } from '@/components/navigation/appNavigation';

const DEVICE_PUSH_ROLES = new Set(['STUDENT', 'TEACHER', 'SCHOOL_ADMIN', 'ORGANIZER', 'SUPER_ADMIN']);

const FREE_TRAINING_ROLES = new Set(['STUDENT', 'TEACHER', 'SCHOOL_ADMIN']);

const NOTIFICATION_CENTERS = {
  SCHOOL_ADMIN: SchoolNotificationCenter,
  STUDENT: StudentNotificationCenter,
  TEACHER: TeacherNotificationCenter,
  ORGANIZER: OrganizerNotificationCenter,
};

/**
 * The signed-in frame for every role: side menu on desktop (a student has a
 * row in the top bar instead); app bar, tabs and the "More" page on phones.
 * `isPending`: a school waiting for approval, which
 * has no screens to open yet.
 */
export default function DashboardLayout({ children, isPending = false }) {
  const { data: session } = useSession();
  const [isNavOpen, setIsNavOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams?.get('tab');

  useEffect(() => {
    if (session?.error === 'SessionRevoked') {
      signOutAndForgetDevice({ callbackUrl: '/login' });
    }
  }, [session]);

  useEffect(() => {
    if (!isNavOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = (event) => { if (event.key === 'Escape') setIsNavOpen(false); };
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isNavOpen]);

  if (!session) {
    return (
      <div className="flex min-h-dvh items-center justify-center px-4">
        <div className="flex flex-col items-center text-center" role="status">
          <PravyoLogo variant="icon" compact withSurface />
          <div className="progress-bar mt-5 w-40" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-muted">Loading your workspace…</p>
        </div>
      </div>
    );
  }

  const role = session?.user?.role || 'SCHOOL_ADMIN';
  // Lifelong accounts (left the school) have no school notices to ring.
  const isLifelong = Boolean(session?.user?.lifelong);
  // Independent students have no school work, but they do get event alerts.
  const isIndependent = Boolean(session?.user?.independent);
  const navLinks = isPending ? [] : getRoleNavigationLinks(role, { lifelong: isLifelong, independent: isIndependent, messages: Boolean(session?.user?.messages) });
  const tabLinks = getTabLinks(role, navLinks);
  const messagesLink = navLinks.find((link) => link.href === MESSAGES_PATH);
  const hasDock = Boolean(messagesLink) && pathname !== MESSAGES_PATH;
  const isActive = (link) => isNavLinkActive(link, pathname, currentTab);
  const hasSchoolWork = !isPending && !isLifelong && !isIndependent && !session?.error;
  const hasAlerts = hasSchoolWork || (!isPending && isIndependent && !session?.error);
  const NotificationCenter = hasAlerts ? NOTIFICATION_CENTERS[role] : null;
  const isStudent = role === 'STUDENT';

  const userName = session?.user?.name || session?.user?.email || 'Praavyo';
  const roleName = { SUPER_ADMIN: 'Praavyo admin', SCHOOL_ADMIN: 'School office', TEACHER: 'Teacher', STUDENT: 'Student', ORGANIZER: 'Organiser' }[role] || '';
  const barSub = [roleName, role === 'SCHOOL_ADMIN' ? '' : session?.user?.schoolName].filter(Boolean).join(', ');

  // The screens of the bottom bar need no way back; everything deeper gets one.
  const onTabScreen = tabLinks.some((link) => isOwnScreen(link, pathname, currentTab));
  // The writing editor has its own arrow, which asks before unsaved words are lost.
  const hasOwnBack = pathname.startsWith('/student/writing/');
  const homeHref = (tabLinks[0] || {}).href || '/';
  const goBack = () => (window.history.length > 1 ? router.back() : router.push(homeHref));

  return (
    <div className="min-h-dvh">
      {/* Schools registered before IEMIS became compulsory are asked for it. */}
      {role === 'SCHOOL_ADMIN' && !isPending && <IemisReminder />}

      <div id="desktop-navigation" className={isStudent ? 'lg:hidden' : undefined}>
        <Sidebar
          role={role}
          isPending={isPending}
          isMobileOpen={isNavOpen}
          onNavigate={() => setIsNavOpen(false)}
        />
      </div>

      <div className={`app-main ${isStudent ? 'has-topnav' : ''}`}>
        {/* On desktop only the roles with a notification bell keep this bar. */}
        <header className={`app-topbar cas-print-hide ${NotificationCenter || isStudent ? '' : 'lg:hidden'}`}>
          {isStudent && <Link href={homeHref} className="bar-logo hidden lg:grid" aria-label="Praavyo, first screen"><PravyoLogo variant="icon" compact /></Link>}
          {isStudent && !isLifelong && <TopSearch />}
          {onTabScreen || isPending || hasOwnBack ? (
            <span className="lg:hidden"><span className="bar-logo"><PravyoLogo variant="icon" compact /></span></span>
          ) : (
            <button type="button" onClick={goBack} className="bar-back" aria-label="Go back"><ArrowLeft aria-hidden="true" /></button>
          )}
          <div className={`min-w-0 flex-1 ${isStudent ? 'lg:invisible' : ''}`}>
            <p className="bar-title">{userName}</p>
            {barSub && <p className="bar-sub">{barSub}</p>}
          </div>
          {/* The side menu has it on desktop. */}
          <span className="lg:hidden"><InstallAppButton /></span>
          {isStudent && <MessagesSign link={messagesLink} />}
          {isStudent ? (
            <StudentTopNav links={navLinks} isActive={isActive} name={userName} indicatorsEnabled={hasAlerts}>
              {NotificationCenter && <div className="bar-action"><NotificationCenter /><span aria-hidden="true">Alerts</span></div>}
            </StudentTopNav>
          ) : NotificationCenter && <div className="bar-action"><NotificationCenter /></div>}
        </header>

        <main className="min-h-dvh overflow-x-hidden">
          <div className={`app-frame ${hasDock ? 'lg:!pb-20' : ''}`}>
            {/* Keeps the device's alerts working (lib/devicePush.js); a popup asks
                to turn them on after signing in. Not on the pages that show the full card. */}
            {DEVICE_PUSH_ROLES.has(role) && hasAlerts &&
              pathname !== '/student/account' && currentTab !== 'settings' &&
              !['/teacher/settings', '/organizer/settings', '/admin/settings'].includes(pathname) && <DevicePushBanner role={role} />}
            {isStudent && <ScreenHead link={navLinks.find((link) => link.href.split('?')[0] === pathname)} pathname={pathname} hasSearch={navLinks.some((link) => link.href === '/student/search')} />}
            <ScreenTabs links={navLinks} pathname={pathname} currentTab={currentTab} section={searchParams?.get('section')} indicatorsEnabled={hasAlerts} />
            {FREE_TRAINING_ROLES.has(role) && hasAlerts && tabLinks[0] && isOwnScreen(tabLinks[0], pathname, currentTab) && <FreeTrainingNotice />}
            {tabLinks[0] && isOwnScreen(tabLinks[0], pathname, currentTab) && <InstallPopup />}
            {children}
          </div>
        </main>
      </div>

      {hasDock && <MessagesDock />}

      <AppTabBar
        links={tabLinks}
        allLinks={navLinks}
        isActive={isActive}
        onOpenMenu={() => setIsNavOpen((prev) => !prev)}
        menuOpen={isNavOpen}
        indicatorsEnabled={hasAlerts}
      />
    </div>
  );
}
