import Link from "next/link";

/**
 * The row of tabs on a Settings page: the same for every user, each part with
 * its own address. Four do not fit beside each other on a phone, so they stand
 * two by two there.
 */
export default function SettingsTabs({ tabs, active, hrefOf, label = "Settings" }) {
  return (
    <nav aria-label={label} className={`tabs tabs-fill mb-4 ${tabs.length === 4 ? "max-sm:grid max-sm:grid-cols-2" : ""}`}>
      {tabs.map(([id, name]) => (
        <Link key={id} href={hrefOf(id)} aria-current={active === id ? "page" : undefined} className={`tab ${active === id ? "is-active" : ""}`}>
          {name}
        </Link>
      ))}
    </nav>
  );
}
