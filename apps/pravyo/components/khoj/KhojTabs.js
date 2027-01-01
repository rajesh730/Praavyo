import Link from "next/link";

/** The two parts of Khoj for a student. */
export default function KhojTabs({ active }) {
  return (
    <nav aria-label="Khoj" className={`mx-auto mb-4 ${active === "words" ? "max-w-2xl" : "max-w-5xl"}`}>
      <div className="tabs tabs-fill">
      {[["words", "Old words", "/student/khoj"], ["research", "Research", "/student/khoj/research"]].map(([key, name, href]) => (
        <Link key={key} href={href} aria-current={active === key ? "page" : undefined} className={`tab ${active === key ? "is-active" : ""}`}>{name}</Link>
      ))}
      </div>
    </nav>
  );
}
