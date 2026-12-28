import { LockKeyhole } from "lucide-react";

/** Why the picture is locked, and how far the student is. */
export default function PhotoLock({ lock }) {
  return (
    <div className="space-y-2 text-left">
      <p className="flex items-start gap-2 font-semibold text-ink">
        <LockKeyhole aria-hidden size={18} className="mt-0.5 shrink-0 text-muted" />
        <span>Want to upload your picture? Reach {lock.need} points.</span>
      </p>
      <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label="Points" aria-valuemin={0} aria-valuemax={lock.need} aria-valuenow={lock.points}>
        <div className="h-full rounded-full bg-marigold" style={{ width: `${(lock.points / lock.need) * 100}%` }} />
      </div>
      <p className="text-sm text-muted">{lock.points} of {lock.need} points</p>
    </div>
  );
}
