"use client";

import Link from "next/link";
import { Ellipsis, LogOut, Search } from "lucide-react";
import PersonPhoto from "@/components/profile/PersonPhoto";
import { signOutAndForgetDevice } from "@pravyo/ui/signOutDevice";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import { MESSAGES_PATH } from "@/lib/chat/chatRules";
import { PROFILE_PATH } from "@/lib/students/studentScreens";
import useWorkIndicators from "@/lib/client/useWorkIndicators";
import { getTopLinks, linkIndicator } from "./appNavigation";

const SEARCH_PATH = "/student/search";

/** The box in the top bar of a laptop. */
export function TopSearch() {
  return (
    <form action={SEARCH_PATH} role="search" className="topsearch">
      <Search aria-hidden="true" />
      <input type="search" name="q" maxLength={60} aria-label="Search students and writing" placeholder="Search" />
    </form>
  );
}

/** Messages beside the bell on a phone. Nothing for a student without a class. */
export function MessagesSign({ link }) {
  const { getCount } = useWorkIndicators({ enabled: Boolean(link) });
  if (!link) return null;
  const count = getCount("student.messages");
  return (
    <Link href={link.href} aria-label={count ? `Messages, ${count} new` : "Messages"} className="bar-back relative !mx-0 lg:hidden">
      <link.icon aria-hidden="true" />
      {count > 0 && <span className="count-badge absolute right-0 top-0">{count > 9 ? "9+" : count}</span>}
    </Link>
  );
}

/** The student's menu on a laptop: a row in the top bar. Phones have AppTabBar. `children`: the bell. */
export default function StudentTopNav({ links, isActive, name, indicatorsEnabled = true, children }) {
  const { getIndicator } = useWorkIndicators({ enabled: indicatorsEnabled });
  const { shown, more: rest } = getTopLinks("STUDENT", links);
  // The box in the bar stands for one, the corner of the screen for the other.
  const more = rest.filter((link) => link.href !== SEARCH_PATH && link.href !== MESSAGES_PATH);
  const me = links.find((link) => link.href === PROFILE_PATH);
  const item = (active) => `topnav-item ${active ? "is-active" : ""}`;
  const waiting = (link) => linkIndicator(link, getIndicator)?.count > 0;
  return (
    <nav className="topnav" aria-label="Main navigation">
      {shown.map((link) => {
        const active = isActive(link);
        return (
          <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined} className={item(active)}>
            <span className="topnav-icon"><link.icon aria-hidden="true" />{!active && waiting(link) && <span className="topnav-dot"><span className="sr-only">New</span></span>}</span>
            {link.tab}
          </Link>
        );
      })}
      {children}
      <OptionsMenu
        label="More screens"
        className={item(more.some(isActive))}
        options={[
          ...more.map((link) => ({ label: link.name, icon: link.icon, href: link.href })),
          { label: "Log out", icon: LogOut, onSelect: () => signOutAndForgetDevice({ callbackUrl: "/login" }), danger: true },
        ]}
      >
        <span className="topnav-icon"><Ellipsis aria-hidden="true" />{more.some(waiting) && <span className="topnav-dot"><span className="sr-only">New</span></span>}</span>
        More
      </OptionsMenu>
      {me && (
        <Link href={me.href} aria-current={isActive(me) ? "page" : undefined} className={item(isActive(me))}>
          <span className="topnav-icon"><PersonPhoto name={name} size={24} /></span>
          Me
        </Link>
      )}
    </nav>
  );
}
