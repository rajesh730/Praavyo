"use client";

import Link from "next/link";
import { HREF_INDICATOR_KEYS, currentScreen } from "@/components/navigation/appNavigation";
import useWorkIndicators from "@/lib/client/useWorkIndicators";

/** The row of tabs above screens that share one menu item; nothing elsewhere. */
export default function ScreenTabs({ links = [], pathname, currentTab, indicatorsEnabled = true }) {
  const { getCount } = useWorkIndicators({ enabled: indicatorsEnabled });
  const current = currentScreen(pathname, currentTab);
  const item = links.find((link) => link.tabs?.some(([, href]) => href === current));
  if (!item) return null;
  return (
    <nav aria-label={item.name} className="tabs tabs-fill mb-4 max-w-full cas-print-hide">
      {item.tabs.map(([label, href]) => {
        const active = href === current;
        const count = HREF_INDICATOR_KEYS[href] ? getCount(HREF_INDICATOR_KEYS[href]) : 0;
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`tab ${active ? "is-active" : ""}`}>
            {label}
            {!active && count > 0 && <span className="h-2 w-2 rounded-full bg-danger"><span className="sr-only">New</span></span>}
          </Link>
        );
      })}
    </nav>
  );
}
