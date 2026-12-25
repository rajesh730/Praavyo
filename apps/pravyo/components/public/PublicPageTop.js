import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import PublicShareButton from "@/components/public/PublicShareButton";

/** The first line of one event, training or story: the way back, and its link to share. */
export default function PublicPageTop({ href, label, shareHref, title }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Link href={href} className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-brand-strong"><ArrowLeft aria-hidden /> {label}</Link>
      <PublicShareButton href={shareHref} title={title} className="btn btn-secondary btn-sm" />
    </div>
  );
}
