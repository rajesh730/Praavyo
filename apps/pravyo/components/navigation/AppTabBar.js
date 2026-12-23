"use client";

import Link from "next/link";
import { LayoutGrid } from "lucide-react";
import { HREF_INDICATOR_KEYS, linkHrefs } from "@/components/navigation/appNavigation";
import useWorkIndicators from "@/lib/client/useWorkIndicators";

/**
 * Phone bottom navigation for the signed-in shells: the role's daily screens
 * (getTabLinks) and "More", which opens every other screen. Hidden from the
 * lg breakpoint up, where the side menu is always visible.
 *
 * `links`: the tabs. `allLinks`: the full menu, so "More" can carry a dot when
 * something is waiting on a screen that has no tab of its own.
 */
export default function AppTabBar({ links = [], allLinks = links, isActive, onOpenMenu, menuOpen = false, indicatorsEnabled = true }) {
  const { getCount } = useWorkIndicators({ enabled: indicatorsEnabled });
  const countFor = (link) =>
    linkHrefs(link).reduce((total, href) => total + (HREF_INDICATOR_KEYS[href] ? getCount(HREF_INDICATOR_KEYS[href]) : 0), 0);
  const tabHrefs = new Set(links.map((link) => link.href));
  const others = allLinks.filter((link) => !tabHrefs.has(link.href));
  const waitingInMore = others.some((link) => countFor(link) > 0);
  const moreIsCurrent = menuOpen || others.some((link) => isActive?.(link));

  return (
    <nav className="tabbar cas-print-hide" aria-label="Primary">
      {links.map((link) => {
        const Icon = link.icon;
        const active = !menuOpen && Boolean(isActive?.(link));
        const count = countFor(link);
        return (
          <Link
            key={link.href}
            href={link.href}
            onClick={menuOpen ? onOpenMenu : undefined}
            className={`tabbar-item ${active ? "is-active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            <span className="tabbar-icon">
              {Icon ? <Icon aria-hidden="true" /> : null}
              {count > 0 && <span className="count-badge" aria-label={`${count} new`}>{count > 9 ? "9+" : count}</span>}
            </span>
            <span className="max-w-full truncate px-0.5">{link.tab || link.name}</span>
          </Link>
        );
      })}
      <button
        type="button"
        id="dashboard-mobile-nav-toggle"
        onClick={onOpenMenu}
        className={`tabbar-item ${moreIsCurrent ? "is-active" : ""}`}
        aria-expanded={menuOpen}
        aria-label={waitingInMore ? "More screens, something is waiting" : "More screens"}
      >
        <span className="tabbar-icon">
          <LayoutGrid aria-hidden="true" />
          {waitingInMore && !menuOpen && <span className="tabbar-dot" aria-hidden="true" />}
        </span>
        <span>More</span>
      </button>
    </nav>
  );
}
