'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useSession } from 'next-auth/react';
import { signOutAndForgetDevice } from '@pravyo/ui/signOutDevice';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRememberedState } from '@pravyo/ui/rememberedState';
import { ArrowLeft, LayoutGrid } from 'lucide-react';
import PravyoLogo from '../brand/PravyoLogo.js';
import CasSidebar from './CasSidebar.js';
import {
  CAS_NAV_LINKS, CAS_TO_INTERNAL_LINK, INTERNAL_EXAM_NAV_LINKS,
  TEACHER_CAS_NAV_LINKS, TEACHER_INTERNAL_NAV_LINKS, isCasLinkActive,
} from '../navigation/casNavigation.js';
import { casApiFor } from '../../lib/http/casApi.js';
import { usesResultSheet } from '../../lib/assessment/casResultSheet.js';
import { pickBilingual } from '../../lib/curriculum/casBilingual.js';
import { casFetch, invalidateCasQueryCache, useCasQuery } from '../../lib/client/useCas.js';
import { LIBRARY_SCHOOL_ID } from '@pravyo/core/themeLibrary';
import { configureCasRealtime } from '../../lib/client/casSync.js';
import InstallAppButton from '@pravyo/ui/installApp';

/**
 * The authenticated shell.
 *
 * Fetches the school context once and shares it, so every screen reads the same
 * school, grade list and academic year instead of each refetching them.
 */
const CasContext = createContext(null);
const EMPTY_YEARS = [];

function readStoredLanguage() {
  try {
    return window.localStorage.getItem('cas.lang') === 'ne' ? 'ne' : 'en';
  } catch {
    return 'en';
  }
}

function subscribeToLanguage(onChange) {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
}

const serverLanguage = () => 'en';

export function useCas() {
  const value = useContext(CasContext);
  if (!value) throw new Error('useCas must be used inside CasLayout');
  return value;
}

/**
 * `area` picks the workspace: 'cas' (theme assessment, Grades 1–5 only) or
 * 'internal' (the school's own marks exams, every grade).
 *
 * `audience` picks whose workspace it is: 'school' (the /school/... area, the
 * school's API) or 'teacher' (the /teacher/exams/... area, the teacher's API).
 * Screens call `useCas().api` so they never hard-code either.
 */
export default function CasLayout({ children, embedded = false, area = 'cas', audience = 'school' }) {
  const api = useMemo(() => casApiFor(audience), [audience]);
  const contextPath = api.cas('/context');
  const { data: session, status } = useSession();
  const [isNavOpen, setIsNavOpen] = useState(false);
  const pathname = usePathname();
  const [languageChoice, setLangState] = useState(null);
  const storedLanguage = useSyncExternalStore(
    subscribeToLanguage,
    readStoredLanguage,
    serverLanguage,
  );
  const lang = languageChoice || storedLanguage;
  // Each CAS screen remembers its own academic year until the page is
  // refreshed, so leaving a screen and coming back keeps the same view.
  const [yearByScreen, setYearByScreen] = useRememberedState('cas:year-by-screen', {});
  const yearId = yearByScreen[pathname] || '';
  // `path` presets another screen's year, for a link that opens it.
  const setYearId = useCallback(
    (value, path = pathname) => setYearByScreen((current) => ({ ...current, [path]: value })),
    [pathname, setYearByScreen],
  );

  // Sections, grades and years are edited on the Pravyo dashboard, often in
  // another tab. Start from a fresh copy rather than the per-tab cache...
  useState(() => invalidateCasQueryCache(contextPath));
  const { data: context, loading, error, setData: setContext } = useCasQuery(contextPath);

  const actorSchool = context?.actor?.school;
  useEffect(() => {
    // The live feed belongs to a school; the platform's own library has none.
    configureCasRealtime(actorSchool === LIBRARY_SCHOOL_ID ? '' : actorSchool);
    return () => configureCasRealtime('');
  }, [actorSchool]);

  const refreshContext = useRef(null);
  const firstPath = useRef(pathname);
  // ...and re-read it quietly on returning to the tab and on each CAS screen,
  // so a deleted section disappears without a reload or losing typed work.
  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      if (document.visibilityState !== 'visible') return;
      casFetch(contextPath)
        .then((fresh) => {
          if (cancelled) return;
          invalidateCasQueryCache(contextPath);
          setContext(fresh);
        })
        .catch(() => {});
    };
    refreshContext.current = refresh;
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [setContext, contextPath]);
  useEffect(() => {
    if (pathname !== firstPath.current) refreshContext.current?.();
  }, [pathname]);

  // Language is a per-device display preference, so it belongs in the browser
  // rather than on the school record.
  const setLang = useCallback((next) => {
    setLangState(next);
    try {
      window.localStorage.setItem('cas.lang', next);
    } catch {
      // Not worth surfacing; the choice simply will not persist.
    }
  }, []);

  // A revoked session on the shared Pravyo token signs the user out here too.
  useEffect(() => {
    if (session?.error === 'SessionRevoked') signOutAndForgetDevice({ callbackUrl: '/login' });
  }, [session]);

  useEffect(() => {
    if (!isNavOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isNavOpen]);

  const years = context?.years || EMPTY_YEARS;
  const academicYear =
    years.find((y) => y.id === yearId) || context?.selectedYear || null;

  // CAS assesses Grades 1–5 only; Grades 6–10 have internal exams instead.
  // The super admin's theme library keeps its own grade list. A teacher sees
  // only the grades the school assigned them in this workspace.
  const school = useMemo(() => {
    const row = context?.school || null;
    if (!row || row.library) return row;
    const taught = context?.teacherGrades?.[area === 'internal' ? 'internal' : 'cas'];
    const grades = (row.grades || [])
      .filter((grade) => area !== 'cas' || usesResultSheet(grade))
      .filter((grade) => !taught || taught.includes(grade));
    return { ...row, grades };
  }, [context?.school, context?.teacherGrades, area]);

  const value = useMemo(
    () => ({
      school,
      actor: context?.actor || null,
      years,
      academicYear,
      setYearId,
      lang,
      setLang,
      api,
      // Prefer the selected language, but never hide curriculum text that has
      // only been supplied in the other language.
      t: (en, ne) => pickBilingual(en, ne, lang),
    }),
    [context, school, years, academicYear, setYearId, lang, setLang, api],
  );

  if (status === 'loading' || loading) {
    return (
      <div className={`flex ${embedded ? 'py-16' : 'min-h-dvh'} items-center justify-center px-4`}>
        <div className="flex flex-col items-center text-center" role="status">
          <PravyoLogo variant="icon" compact withSurface />
          <div className="progress-bar mt-5 w-40" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-muted">Loading your workspace…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`flex ${embedded ? 'py-16' : 'min-h-dvh'} items-center justify-center px-4`}>
        <div className="card max-w-md p-6 text-center">
          <h1 className="text-lg">Could not load your school</h1>
          <p className="mt-2 text-sm text-muted">{error}</p>
        </div>
      </div>
    );
  }

  // Embedded: provide the CAS data only, inside another app shell (the super
  // admin's theme library sits in the normal admin dashboard with its menu).
  if (embedded) {
    return <CasContext.Provider value={value}>{children}</CasContext.Provider>;
  }

  const isTeacher = api.audience === 'teacher';
  // Same layout for both: each workspace has its own menu ending in a link to
  // the other one. Teachers get only their screens, on /teacher/exams/...:
  // CAS mark entry and Student Progress (their own students, see
  // casProgressAccess), and Internal Exam mark entry.
  const visibleLinks = isTeacher
    ? (area === 'internal' ? TEACHER_INTERNAL_NAV_LINKS : TEACHER_CAS_NAV_LINKS)
    : (area === 'internal' ? INTERNAL_EXAM_NAV_LINKS : [...CAS_NAV_LINKS, CAS_TO_INTERNAL_LINK]);
  const tabLinks = visibleLinks.slice(0, 4);
  // Teachers return to their Exams page (CAS / Internal Exam chooser).
  const returnHref = isTeacher ? '/teacher/dashboard?tab=exams' : '/school/exams';
  const moreIsCurrent = isNavOpen || visibleLinks.slice(4).some((link) => isCasLinkActive(link, pathname, visibleLinks));
  const isLinkActive = (link) => isCasLinkActive(link, pathname, visibleLinks);

  return (
    <CasContext.Provider value={value}>
      <div className="min-h-dvh">
        <CasSidebar
          school={context?.school}
          academicYear={academicYear}
          isMobileOpen={isNavOpen}
          onNavigate={() => setIsNavOpen(false)}
          links={visibleLinks}
          area={area}
          years={years}
          onYearChange={setYearId}
          returnHref={returnHref}
        />

        <div className="app-main cas-print-flush">
          <header className="app-topbar cas-print-hide">
            <Link href={returnHref} className="bar-back" aria-label="Back to Praavyo"><ArrowLeft aria-hidden="true" /></Link>
            <div className="min-w-0 flex-1">
              <p className="bar-title">{area === 'internal' ? 'Internal Exam' : 'CAS'}{academicYear ? ` ${academicYear.label}` : ''}</p>
              <p className="bar-sub">{context?.school?.name}</p>
            </div>

            {years.length > 1 && (
              <select
                value={academicYear?.id || ''}
                onChange={(e) => setYearId(e.target.value)}
                aria-label="Academic year"
                className="hidden w-auto sm:block"
              >
                {years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.label}
                  </option>
                ))}
              </select>
            )}
            <InstallAppButton />
            <div className="tabs shrink-0" role="group" aria-label="Display language">
              {[
                ['en', 'EN'],
                ['ne', 'ने'],
              ].map(([code, label]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  aria-pressed={lang === code}
                  className={`tab ${lang === code ? 'is-active' : ''} ${code === 'ne' ? 'cas-ne' : ''}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </header>

          <main className="min-h-dvh overflow-x-hidden">
            <div className="app-frame">{children}</div>
          </main>
        </div>

        <nav className="tabbar cas-print-hide" aria-label="CAS">
          {tabLinks.map((link) => {
            const Icon = link.icon;
            const active = isLinkActive(link);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`tabbar-item ${active && !isNavOpen ? 'is-active' : ''}`}
                onClick={() => setIsNavOpen(false)}
                aria-current={active ? 'page' : undefined}
              >
                <span className="tabbar-icon">{Icon ? <Icon aria-hidden="true" /> : null}</span>
                <span className="max-w-full truncate px-0.5">{link.tab || link.name}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setIsNavOpen((open) => !open)}
            className={`tabbar-item ${moreIsCurrent ? 'is-active' : ''}`}
            aria-expanded={isNavOpen}
            aria-label="More screens"
          >
            <span className="tabbar-icon"><LayoutGrid aria-hidden="true" /></span>
            <span>More</span>
          </button>
        </nav>
      </div>
    </CasContext.Provider>
  );
}
