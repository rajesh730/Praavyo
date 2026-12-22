"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, CalendarDays, GraduationCap, Home, LayoutGrid, MessageCircle, Settings, Sprout, UserRound, X } from "lucide-react";
import { useParentApp } from "./ParentAppContext";
import styles from "./ParentDesign.module.css";

// Results and Progress both live under /parent/learning.
const HOME = { href: "/parent", icon: Home, labelKey: "nav.home", exact: true };
const RESULTS = { href: "/parent/learning/cas", match: "/parent/learning", icon: GraduationCap, labelKey: "nav.learning", shortLabelKey: "nav.learningShort" };
const NOTICES = { href: "/parent/notices", icon: Bell, labelKey: "notices.title" };
const MESSAGES = { href: "/parent/messages", icon: MessageCircle, labelKey: "nav.messages" };
const JOURNEY = { href: "/parent/journey", icon: Sprout, labelKey: "nav.journey" };
const EVENTS = { href: "/parent/events", icon: CalendarDays, labelKey: "nav.events" };
const CHILD = { href: "/parent/child", icon: UserRound, labelKey: "nav.child" };
const SETTINGS = { href: "/parent/settings", icon: Settings, labelKey: "settings.title" };

// The phone bar holds the four daily screens; the rest open from "More".
const TABS = [HOME, RESULTS, NOTICES, MESSAGES];
const MORE = [CHILD, JOURNEY, EVENTS, SETTINGS];
const RAIL = [HOME, RESULTS, NOTICES, MESSAGES, CHILD, JOURNEY, EVENTS];

const isCurrent = (item, pathname) => (item.exact ? pathname === item.href : pathname.startsWith(item.match || item.href));

function NavLink({ item, badges, compact = false, muted = false, onClick }) {
  const pathname = usePathname();
  const { t } = useParentApp();
  const active = !muted && isCurrent(item, pathname);
  const Icon = item.icon;
  const count = badges[item.href] || 0;
  return <Link href={item.href} onClick={onClick} aria-current={active ? "page" : undefined} className={styles.navLink}>
    <span className={styles.navIcon}>
      <Icon aria-hidden="true" strokeWidth={1.9} />
      {count > 0 && <span className={styles.badge} aria-label={t("nav.newCount", { count })}>{count > 9 ? "9+" : count}</span>}
    </span>
    <span>{t(compact && item.shortLabelKey ? item.shortLabelKey : item.labelKey)}</span>
  </Link>;
}

export default function ParentBottomNav({ badges = {} }) {
  const { t } = useParentApp();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const waiting = MORE.some((item) => badges[item.href] > 0);
  return <>
    {open && <section id="parent-more" className={`${styles.morePage} cas-print-hide`} aria-label={t("nav.more")}>
      <header><h2>{t("nav.more")}</h2>
        <button type="button" onClick={close} className="btn-icon btn-ghost" aria-label={t("nav.close")}><X aria-hidden="true" /></button>
      </header>
      <ul>{MORE.map((item) => <li key={item.href}><NavLink item={item} badges={badges} onClick={close} /></li>)}</ul>
    </section>}
    <nav className={`${styles.bottomNav} cas-print-hide`} aria-label={t("nav.parentNavigation")}>
      <ul className={styles.navList}>
        {TABS.map((item) => <li key={item.href}><NavLink item={item} badges={badges} compact muted={open} onClick={close} /></li>)}
        <li><button type="button" className={styles.navLink} aria-expanded={open} aria-controls="parent-more"
          data-current={open || MORE.some((item) => isCurrent(item, pathname))} onClick={() => setOpen(!open)}>
          <span className={styles.navIcon}><LayoutGrid aria-hidden="true" strokeWidth={1.9} />{waiting && <span className="tabbar-dot" aria-hidden="true" />}</span>
          <span>{t("nav.more")}</span>
        </button></li>
      </ul>
    </nav>
  </>;
}

export function ParentNavRail({ badges = {} }) {
  const { t } = useParentApp();
  return <nav className={`${styles.rail} cas-print-hide`} aria-label={t("nav.parentNavigation")}>
    <div className={styles.railBrand}><Link href="/parent" className={styles.brand}><strong>Praavyo</strong><span>{t("home.parentSpace")}</span></Link></div>
    <ul className={styles.navList}>{RAIL.map((item) => <li key={item.href}><NavLink item={item} badges={badges} /></li>)}</ul>
  </nav>;
}
