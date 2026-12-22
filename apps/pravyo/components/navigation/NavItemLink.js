"use client";

import Link from "next/link";
import WorkIndicatorBadge from "@/components/work-indicators/WorkIndicatorBadge";

export default function NavItemLink({
  href,
  label,
  icon: Icon,
  active = false,
  onClick,
  indicator,
  className = "",
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`nav-item ${active ? "is-active" : ""} ${className}`}
    >
      <span className="nav-icon"><Icon aria-hidden="true" /></span>
      <span className="nav-label">{label}</span>
      {indicator && (
        <WorkIndicatorBadge
          count={indicator.count}
          tone={indicator.tone}
          label={indicator.label}
          compact
        />
      )}
    </Link>
  );
}
