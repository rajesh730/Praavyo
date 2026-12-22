'use client';

import Link from 'next/link';

/**
 * One sidebar row.
 *
 * A compact icon and label keep the assessment workspace easy to scan without
 * turning navigation into a collection of visual tiles.
 */
export default function NavItemLink({
  href,
  label,
  initials,
  icon: Icon,
  active = false,
  onClick,
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`nav-item ${active ? 'is-active' : ''}`}
    >
      <span className="nav-icon">{Icon ? <Icon aria-hidden="true" /> : <span className="text-2xs font-semibold">{initials}</span>}</span>
      <span className="nav-label">{label}</span>
    </Link>
  );
}
