import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Letters } from "@/components/khoj/KhojHero";
import { KHOJ_PATH, STUDENT_KHOJ_PATH } from "@/lib/khoj/khoj";
import { plural } from "@/lib/shared/plural";
import styles from "./Khoj.module.css";

/** The way into the camp. `camp`: from khojCard(), null while it is closed. `student`: on the Wall. */
export default function KhojWallCard({ camp, student = false, className = "" }) {
  if (!camp) return null;
  return (
    <Link href={student ? STUDENT_KHOJ_PATH : KHOJ_PATH} className={`${styles.hero} ${styles.card} ${className}`}>
      <Letters />
      <span className="min-w-0 flex-1">
        <span className="block font-bold">Praavyo <span className={styles.gold}>Khoj</span>: save an old word</span>
        <span className="block truncate text-sm">{camp.latest ? `${plural(camp.words, "word")} saved. Newest: ${camp.latest}` : "Be the first to save one"}</span>
      </span>
      <ChevronRight aria-hidden size={20} className="shrink-0" />
    </Link>
  );
}
