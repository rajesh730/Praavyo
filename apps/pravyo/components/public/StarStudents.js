import Link from "next/link";
import { Trophy } from "lucide-react";
import PersonPhoto from "@/components/profile/PersonPhoto";
import { writtenIn } from "@/lib/writing/writtenIn";

/** One student and what they wrote. The writing opens; the name does too when the profile is public. */
function Star({ star, label, winner = false }) {
  const about = [writtenIn({ authorGrade: star.grade }), star.schoolName].filter(Boolean).join("\u00a0· ");
  const person = (
    <>
      <PersonPhoto name={star.name} url={star.photoUrl} size={winner ? 56 : 40} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ink">{star.name}</span>
        <span className="block truncate text-xs text-muted">{about}</span>
      </span>
    </>
  );
  return (
    <li className={`card flex w-64 shrink-0 flex-col p-3 lg:w-auto ${winner ? "border-marigold" : ""}`}>
      {label && (
        <span className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted">
          {winner && <Trophy aria-hidden size={14} className="text-warning" />}{label}
        </span>
      )}
      {star.profileHref
        ? <Link href={star.profileHref} className="flex min-h-10 items-center gap-2.5 no-underline">{person}</Link>
        : <span className="flex min-h-10 items-center gap-2.5">{person}</span>}
      <Link href={`/writings/${star.id}`} className="mt-1 flex min-h-10 items-center text-sm font-semibold text-brand-strong">
        <span className="line-clamp-2 break-words">{star.title || "Student writing"}</span>
      </Link>
    </li>
  );
}

export const hasStars = ({ winner, newWriters, latest }) => Boolean(winner) || newWriters.length + latest.length > 0;

/** Students to be proud of: one sliding row on a phone, a column on a computer. */
export default function StarStudents({ stars }) {
  if (!hasStars(stars)) return null;
  const { winner, newWriters, latest } = stars;
  const onlyLatest = !winner && newWriters.length === 0;
  return (
    <section aria-labelledby="star-students" className="min-w-0">
      <h2 id="star-students" className="mb-2">{onlyLatest ? "Latest writers" : "Star Students"}</h2>
      <ul className="scrollbar-hidden -mx-4 my-0 flex list-none gap-3 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:px-0.5 lg:flex-col lg:overflow-visible">
        {winner && <Star star={winner} label="Writer of the week" winner />}
        {newWriters.map((star) => <Star key={star.id} star={star} label="New writer" />)}
        {latest.map((star) => <Star key={star.id} star={star} label={onlyLatest ? "" : "Latest writer"} />)}
      </ul>
      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-muted">
        Want to be here?
        <Link href="/student/login" className="inline-flex min-h-10 items-center font-semibold text-brand-strong">Start writing</Link>
      </p>
    </section>
  );
}
