import Link from "next/link";
import { plural } from "@/lib/shared/plural";

/** "12 followers  8 following" under a name. `hrefs`: where each list is, for whoever may open it. */
export default function FollowNumbers({ numbers, hrefs }) {
  if (!numbers) return null;
  const [count, word] = plural(numbers.followers, "follower").split(" ");
  const part = (number, label, href) => {
    const inside = <><strong className="text-ink">{number}</strong> {label}</>;
    return href ? <Link href={href} className="inline-flex min-h-10 items-center gap-1 text-body hover:underline">{inside}</Link> : <span className="inline-flex min-h-10 items-center gap-1 text-body">{inside}</span>;
  };
  return <p className="flex flex-wrap gap-x-5">{part(count, word, hrefs?.followers)}{part(numbers.following, "following", hrefs?.following)}</p>;
}
