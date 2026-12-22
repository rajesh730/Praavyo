'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { signOutAndForgetDevice } from '@pravyo/ui/signOutDevice';
import { useEffect } from 'react';
import { LogOut as FaSignOutAlt, X as FaTimes, ArrowLeft as FaArrowLeft } from 'lucide-react';
import PravyoLogo from '../brand/PravyoLogo.js';
import NavItemLink from '../navigation/NavItemLink.js';
import { CAS_NAV_LINKS, isCasLinkActive } from '../navigation/casNavigation.js';

export default function CasSidebar({ school, academicYear, isMobileOpen, onNavigate, years = [], onYearChange, links = CAS_NAV_LINKS, returnHref = '/school/dashboard', area = 'cas' }) {
  const { data: session } = useSession();
  const pathname = usePathname();

  /**
   * A revoked session must not linger on screen.
   *
   * The shared jwt callback re-reads `authVersion` from the user record and
   * flags a session the school has since revoked; this clears it on the next
   * render rather than leaving a signed-out user looking at assessment data.
   */
  useEffect(() => {
    if (session?.error === 'SessionRevoked') {
      signOutAndForgetDevice({ callbackUrl: '/login' });
    }
  }, [session]);

  return (
    <aside className="app-sidebar cas-print-hide" data-open={isMobileOpen ? 'true' : 'false'} aria-label="CAS navigation">
      <div className="app-sidebar-head">
        <span className="hidden lg:block"><span className="bar-logo"><PravyoLogo variant="icon" compact /></span></span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-semibold leading-tight text-ink">{area === 'internal' ? 'Internal Exam' : 'CAS'}</p>
          <p className="truncate text-xs text-muted">
            {school?.name || session?.user?.schoolName || 'School'}
          </p>
        </div>
        <button
          type="button"
          onClick={onNavigate}
          className="app-sidebar-close btn-icon btn-ghost -mr-2"
          aria-label="Close navigation"
        >
          <FaTimes />
        </button>
      </div>

      {academicYear && (
        <div className="px-4 pt-3">
          <div className="flex min-h-11 items-center justify-between gap-3 rounded-control bg-surface-2 px-3 text-sm">
            <span className="text-muted">Academic year</span>
            <span className={`font-semibold text-ink ${years.length > 1 ? 'hidden lg:inline' : ''}`}>{academicYear.label}</span>
            {/* On desktop the year is chosen in the top bar. */}
            {years.length > 1 && (
              <select value={academicYear.id || ''} onChange={(event) => onYearChange?.(event.target.value)} aria-label="Academic year" className="w-auto lg:hidden">
                {years.map((year) => <option key={year.id} value={year.id}>{year.label}</option>)}
              </select>
            )}
          </div>
        </div>
      )}

      <nav className="app-sidebar-nav">
        <p className="nav-section">{area === 'internal' ? 'Internal Exam' : 'Assessment'}</p>
        <div className="nav-grid">
        {links.map((link) => (
          <NavItemLink
            key={link.href}
            href={link.href}
            label={link.name}
            initials={link.initials}
            icon={link.icon}
            active={isCasLinkActive(link, pathname, links)}
            onClick={onNavigate}
          />
        ))}
        </div>
      </nav>

      <div className="app-sidebar-foot">
        {/* The way out of the CAS workspace. Same app, same session — this is
            ordinary navigation, not a hand-off to another origin — but CAS
            replaces the Pravyo chrome rather than nesting in it, so without
            this link there is no visible route back. */}
        <Link href={returnHref} className="nav-item">
          <FaArrowLeft />
          <span>Back to Praavyo</span>
        </Link>
        <button
          type="button"
          onClick={() => signOutAndForgetDevice({ callbackUrl: '/login' })}
          className="nav-item w-full hover:!bg-danger-soft hover:!text-danger"
        >
          <FaSignOutAlt />
          <span>Log out</span>
        </button>
      </div>
    </aside>
  );
}
