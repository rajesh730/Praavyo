"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { Settings } from "lucide-react";
import { useParentApp } from "./ParentAppContext";
import ChildSwitcher from "./ChildSwitcher";
import ParentBottomNav, { ParentNavRail } from "./ParentBottomNav";
import ParentNotificationBell from "./ParentNotificationBell";
import { ParentNotificationProvider } from "./ParentNotificationContext";
import styles from "./ParentDesign.module.css";
import InstallAppButton from "@pravyo/ui/installApp";
import FreeTrainingNotice from "@/components/freeTraining/FreeTrainingNotice";
import InstallPopup from "@/components/pwa/InstallPopup";
import DevicePushBanner from "@/components/notifications/DevicePushBanner";

/** Whose page this is. Home and the child switcher name the child themselves. */
export function ParentBrand({ atHome, childList, selectedChild }) {
  const child = !atHome && childList.length === 1 ? selectedChild : null;
  return <Link href="/parent" className={styles.brand} data-app={!child}>
    <strong>{child?.name || "Praavyo"}</strong>
    {child?.school?.name && <span>{child.school.name}</span>}
  </Link>;
}

export default function ParentAppShell({ children }) {
  const { loading, error, needsChildLink, selectedChildId, childList, selectedChild, simpleMode, t, reload, badges } = useParentApp();
  const pathname = usePathname();
  const router = useRouter();

  // Publish the sticky header's real height as --parent-header-h, so sticky
  // headings inside pages (Journey years) sit just under it. The height
  // changes with one or several children, simple mode and the phone's notch.
  const headerObserver = useRef(null);
  const headerRef = useCallback((node) => {
    headerObserver.current?.disconnect();
    headerObserver.current = null;
    if (!node || typeof ResizeObserver === "undefined") return;
    const publish = () => document.documentElement.style.setProperty("--parent-header-h", `${node.offsetHeight}px`);
    publish();
    headerObserver.current = new ResizeObserver(publish);
    headerObserver.current.observe(node);
  }, []);

  useEffect(() => {
    if (!loading && needsChildLink && pathname !== "/parent/link") router.replace("/parent/link");
  }, [loading, needsChildLink, pathname, router]);

  if (loading || error) return <div className={styles.shell}>
    <main className={styles.main}><div className={styles.content} role="status">
      <p>{t(error ? "common.somethingWrong" : "common.loading")}</p>
      {error ? <button type="button" className={styles.action} onClick={reload}>{t("common.retry")}</button> :
        <div className={styles.skeleton} aria-hidden="true" />}
    </div></main>
  </div>;

  return <ParentNotificationProvider><div className={styles.shell} data-simple={simpleMode}>
    <a href="#parent-content" className={styles.skip}>{t("nav.skipContent")}</a>
    <div className={styles.frame}>
      <ParentNavRail badges={badges} />
      <div className={styles.workspace}>
        <header ref={headerRef} className={`${styles.header} cas-print-hide`}>
          <div className={styles.toolbar}>
            <ParentBrand atHome={pathname === "/parent"} childList={childList} selectedChild={selectedChild} />
            <div className={styles.tools}>
              <InstallAppButton />
              <ParentNotificationBell />
              <Link
                href="/parent/settings"
                aria-label={t("settings.title")}
                title={t("settings.title")}
                aria-current={pathname === "/parent/settings" ? "page" : undefined}
                className={styles.tool}
              >
                <Settings aria-hidden="true" strokeWidth={1.8} />
              </Link>
            </div>
          </div>
          <ChildSwitcher />
        </header>
        <main id="parent-content" tabIndex={-1} className={styles.main}>
          {/* Remount child-specific pages immediately, so old data/drafts never
              remain under a newly selected child's name while requests load. */}
          <div key={selectedChildId} className={styles.content}>
            {/* Keeps this phone's alerts working; a popup asks to turn them on after signing in. */}
            {pathname !== "/parent/settings" && <DevicePushBanner role="PARENT" t={t} />}
            {pathname === "/parent" && <FreeTrainingNotice language={t.locale} />}
            {pathname === "/parent" && <InstallPopup language={t.locale} />}
            {children}
          </div>
        </main>
      </div>
    </div>
    <ParentBottomNav badges={badges} />
  </div></ParentNotificationProvider>;
}
