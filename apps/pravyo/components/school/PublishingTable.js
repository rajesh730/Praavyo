"use client";

import useIsPhone from "@pravyo/ui/useIsPhone";
import AppDate from "@/components/common/AppDate";

/**
 * Student writing with a switch or two per piece: Free Writing (School wall,
 * Global wall) and a class teacher's choice for the magazine. A row opens the
 * writing to read. A phone shows the same as a list.
 */
export default function PublishingTable({
  rows,
  statusHeader,
  renderStatus,
  // optional second status column (Free Writing: School wall + Global wall)
  status2Header = "",
  renderStatus2 = null,
  onOpen,
  isNew = () => false,
}) {
  const isPhone = useIsPhone();
  const stop = (event) => event.stopPropagation();

  if (isPhone) {
    return (
      <ul className="list m-0 list-none divide-y divide-line p-0">
        {rows.map((row) => {
          const fresh = isNew(row);
          return (
            <li key={row.id} className={fresh ? "bg-warning-soft/60" : ""}>
              <button type="button" onClick={() => onOpen(row)} className="block w-full px-3.5 pt-3 text-left">
                <span className="flex items-start justify-between gap-2">
                  <span className="min-w-0 break-words font-semibold text-ink">{row.title}</span>
                  {fresh && <span className="badge badge-warning shrink-0">New</span>}
                </span>
                <span className="block text-sm text-muted">
                  {[row.authorStudent?.name || "Student", row.authorStudent?.grade].filter(Boolean).join("\u00a0· ")}
                </span>
              </button>
              <div className="flex flex-wrap items-center gap-x-5 px-3.5 pb-1.5 text-sm text-ink">
                <span className="inline-flex min-h-10 items-center gap-2">{statusHeader} {renderStatus(row)}</span>
                {renderStatus2 && <span className="inline-flex min-h-10 items-center gap-2">{status2Header} {renderStatus2(row)}</span>}
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="overflow-hidden rounded-card border border-line bg-surface">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line bg-surface-2 text-xs font-semibold text-muted">
          <tr>
            <th scope="col" className="px-4 py-3">Writing</th>
            <th scope="col" className="px-4 py-3">Student</th>
            <th scope="col" className="px-4 py-3">Grade</th>
            <th scope="col" className="px-4 py-3">{statusHeader}</th>
            {renderStatus2 && <th scope="col" className="px-4 py-3">{status2Header}</th>}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((row) => {
            const fresh = isNew(row);
            return (
              <tr
                key={row.id}
                onClick={() => onOpen(row)}
                className={`cursor-pointer transition-colors ${fresh ? "bg-warning-soft/60 hover:bg-warning-soft" : "hover:bg-surface-2"}`}
              >
                <td className="max-w-0 px-4 py-3">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-semibold text-ink">{row.title}</span>
                    {fresh && <span className="badge badge-warning shrink-0 text-2xs">New</span>}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">
                    Posted <AppDate value={row.submittedAt || row.updatedAt} mode="dateTime" />
                  </span>
                </td>
                <td className="whitespace-nowrap px-4 py-3 font-semibold text-ink">{row.authorStudent?.name || "Student"}</td>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{row.authorStudent?.grade || "—"}</td>
                <td className="whitespace-nowrap px-4 py-3 text-muted" onClick={stop}>{renderStatus(row)}</td>
                {renderStatus2 && <td className="whitespace-nowrap px-4 py-3 text-muted" onClick={stop}>{renderStatus2(row)}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * An on/off switch with its state in words beside it ("Shown" / "Not shown").
 * A phone leaves the words out, because the name of the switch stands before it.
 */
export function PlacementSwitch({
  on,
  busy = false,
  label,
  onToggle,
  onText = "Shown",
  offText = "Not shown",
}) {
  const isPhone = useIsPhone();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={busy}
      onClick={(event) => {
        event.stopPropagation();
        onToggle();
      }}
      className="inline-flex items-center gap-2 whitespace-nowrap text-sm disabled:cursor-not-allowed disabled:opacity-50 max-sm:min-h-10"
    >
      <span className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors ${on ? "bg-success" : "bg-line-strong"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? "left-[1.375rem]" : "left-0.5"}`} />
      </span>
      {!isPhone && <span className={on ? "font-semibold text-success" : "text-muted"}>{on ? onText : offText}</span>}
    </button>
  );
}
