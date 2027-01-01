import { Building2, School } from "lucide-react";

/** Who organises an event: their small picture and their name. */
export default function EventHost({ host }) {
  if (!host?.name) return null;
  const Icon = host.kind === "SCHOOL" ? School : Building2;
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      {host.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={host.logoUrl} alt="" className="h-5 w-5 shrink-0 rounded-sm object-contain" />
      ) : (
        <Icon aria-hidden size={16} className="shrink-0" />
      )}
      <span className="min-w-0 break-words">{host.name}</span>
    </span>
  );
}
