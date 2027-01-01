import { User } from "lucide-react";

const KIND = { SCHOOL: "Your school", PRAAVYO: "Praavyo", ORGANIZER: "Organisation", STUDENT: "Student" };

/** Who gave the topic: the logo, the name, and what they are. */
export default function TopicGiver({ topic }) {
  const { giver, giverName, giverGrade } = topic;
  const logo = giver === "PRAAVYO" ? "/app-icon-192.png" : topic.logoUrl;
  const kind = giver === "PRAAVYO" ? "For every student" : giver === "STUDENT" && giverGrade ? `Student, ${giverGrade}` : KIND[giver];
  return (
    <span className="flex items-center gap-2.5">
      <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-surface text-sm font-semibold text-brand-strong">
        {logo
          // eslint-disable-next-line @next/next/no-img-element -- small logos served by our own media route
          ? <img src={logo} alt="" className="h-full w-full object-contain" />
          : giver === "STUDENT" ? <User size={18} /> : giverName.slice(0, 1)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-ink">{giverName}</span>
        <span className="block text-sm text-muted">{kind}</span>
      </span>
    </span>
  );
}
