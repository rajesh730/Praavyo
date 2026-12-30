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
    <li className={`flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 ${isNew ? styles.new : ""}`}>
      <div className="min-w-0 flex-1 basis-full sm:basis-0">
        <div className="flex flex-wrap items-baseline gap-x-2">
          <p className="min-w-0 text-xl font-bold text-ink [overflow-wrap:anywhere]">{row.word}</p>
          <span className="font-bold text-amber-600" aria-hidden="true">—</span>
          <p className="min-w-0 text-body [overflow-wrap:anywhere]">{row.meaning}</p>
        </div>
        {row.knownBy > 1 && <p className="text-xs text-muted">{plural(row.knownBy, "student")} saved this word</p>}
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-none sm:w-48">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-bold text-brand-strong" aria-hidden="true">{row.name.slice(0, 1).toUpperCase()}</span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-ink [overflow-wrap:anywhere]">{row.name}</p>
          <p className="text-xs text-muted">{row.grade && <>{row.grade}{"\u00a0· "}</>}<AppDate value={row.at} /></p>
        </div>
      </div>
      {options.length > 0 && <OptionsMenu label={`Options for ${row.word}`} title={row.word} options={options} />}
    </li>
  );
}
