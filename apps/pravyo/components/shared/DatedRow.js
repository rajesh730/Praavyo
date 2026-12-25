import DateTile from "@/components/common/DateTile";

/** A title that shares its line with the ⋮ button leaves this much room for it. */
export const MENU_ROOM = "pr-9";

/**
 * One dated thing in a list, such as a notice, an inquiry or feedback: its day,
 * then its words across the rest of the width. `menu`, what can be done with
 * it, stands in the corner, so only the title gives way to it.
 */
export default function DatedRow({ date, tone = "brand", fresh = false, menu = null, children }) {
  return (
    <li className={`relative flex gap-3 p-3.5 sm:gap-4 sm:p-4 ${fresh ? "bg-brand-soft/40" : ""}`}>
      {fresh && <span className="absolute inset-y-0 left-0 w-1 bg-brand" aria-hidden />}
      {date && <DateTile value={date} tone={tone} />}
      <div className="min-w-0 flex-1">{children}</div>
      {menu && <div className="absolute right-1 top-1.5 sm:right-2">{menu}</div>}
    </li>
  );
}

/** Its title and message, two lines each until the row is opened. */
export function DatedRowText({ title, text, open, onToggle, lang, hasMenu = false }) {
  return (
    <button type="button" onClick={onToggle} aria-expanded={open} className="block w-full text-left">
      <span className={`break-words font-semibold text-ink ${open ? "block" : "line-clamp-2"} ${hasMenu ? MENU_ROOM : ""}`} lang={lang}>{title}</span>
      {text && <span className={`mt-0.5 break-words text-sm ${open ? "block whitespace-pre-wrap text-body" : "line-clamp-2 text-muted"}`} lang={lang}>{text}</span>}
    </button>
  );
}
