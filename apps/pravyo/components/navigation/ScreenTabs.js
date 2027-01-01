"use client";

import Link from "next/link";
import { HREF_INDICATOR_KEYS, currentScreen } from "@/components/navigation/appNavigation";
import useWorkIndicators from "@/lib/client/useWorkIndicators";

/** The row of tabs above screens that share one menu item; nothing elsewhere. */
export default function ScreenTabs({ links = [], pathname, currentTab, section, indicatorsEnabled = true }) {
  const { getCount } = useWorkIndicators({ enabled: indicatorsEnabled });
  const current = currentScreen(pathname, currentTab);
  // `keepTabs`: the pages inside a tab show the row as well.
  const isInside = (link, href, from) => Boolean(link.keepTabs && pathname?.startsWith(`${href}/`)) || Boolean(from && pathname === from);
  const item = links.find((link) => link.tabs?.some(([, href, from]) => href === current || isInside(link, href, from)));
  if (!item) return null;
  // Settings: some tabs are a part of one screen, named by `&section=`.
  const part = `${current}&section=${section}`;
  // Five long names still stand in one row on a phone, a little smaller.
  const long = item.tabs.length === 5 && item.tabs.map(([label]) => label).join("").length > 36;
  const open = section && item.tabs.some(([, href]) => href === part) ? part : current;
  return (
    <nav aria-label={item.name} className={`tabs tabs-fill ${long ? "tabs-long" : ""} mb-4 max-w-full cas-print-hide`}>
      {item.tabs.map(([label, href, from]) => {
        const active = href === open || isInside(item, href, from);
        const count = HREF_INDICATOR_KEYS[href] ? getCount(HREF_INDICATOR_KEYS[href]) : 0;
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`tab relative ${active ? "is-active" : ""}`}>
            {label}
            {!active && count > 0 && <span className="absolute right-0.5 top-1.5 h-2 w-2 rounded-full bg-danger"><span className="sr-only">New</span></span>}
          </Link>
        );
      })}
    </nav>
  );
}
