import { Flag, Trash2 } from "lucide-react";
import OptionsMenu from "@pravyo/ui/optionsMenu";
import AppDate from "@/components/common/AppDate";
import { plural } from "@/lib/shared/plural";
import styles from "./Khoj.module.css";

/** One saved word, as a post. `onReport` and `onDelete` only for a signed-in student. */
export default function WordCard({ row, isNew = false, onReport, onDelete }) {
  const options = [
    row.isMine && onDelete && { label: "Delete my word", icon: Trash2, danger: true, onSelect: () => onDelete(row) },
    !row.isMine && onReport && { label: "Report", icon: Flag, onSelect: () => onReport(row) },
  ].filter(Boolean);
  return (
    <li className={`card p-4 ${isNew ? styles.new : ""}`}>
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-soft font-bold text-brand-strong" aria-hidden="true">{row.name.slice(0, 1).toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink [overflow-wrap:anywhere]">{row.name}</p>
          <p className="text-sm text-muted">{[row.grade, row.district].filter(Boolean).join(", ")}{"\u00a0· "}<AppDate value={row.at} /></p>
        </div>
        {options.length > 0 && <OptionsMenu label={`Options for ${row.word}`} title={row.word} options={options} />}
      </div>
      <div className={`${styles.word} mt-3`}>
        <p>{row.word}</p>
        <p className="mt-1 text-body [overflow-wrap:anywhere]">{row.meaning}</p>
      </div>
      <p className="mt-3 text-sm text-muted">
        {row.toldBy === "I knew it" ? "Knew it already" : `Told by: ${row.toldBy.toLowerCase()}`}
        {row.knownBy > 1 && <>{"\u00a0· "}{plural(row.knownBy, "student")} saved this word</>}
      </p>
    </li>
  );
}
