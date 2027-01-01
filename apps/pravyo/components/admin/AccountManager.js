"use client";

import { useState } from "react";
import SchoolSupport from "./SchoolSupport";
import { Eye, EyeOff, KeyRound, SquarePen, ToggleLeft, ToggleRight, Trash2 } from "lucide-react";
import useShowMore from "@pravyo/ui/showMore";
import { EmailLink, PhoneLink } from "@/components/shared/ContactLink";
import AppDate from "@/components/common/AppDate";
import EmptyState from "@/components/shared/EmptyState";
import RowToggle from "@/components/shared/RowToggle";
import { SCHOOLS, accountState, canSignIn } from "@/lib/admin/accounts";
import { plural } from "@/lib/shared/plural";
import useAccountActions from "./useAccountActions";
import useAccountFilter from "./useAccountFilter";

/**
 * Super Admin's list of schools or of organisers (`kind`: lib/admin/accounts.js).
 * On a phone a row is its name and place; a tap shows who to call and what can
 * be done. `rows` are the saved records; a change comes back through `onSaved`.
 */
export default function AccountManager({ kind, rows, onSaved, onDeleted, support, onSupportSaved }) {
  const [selectedSchool, setSelectedSchool] = useState(null);
  const rowOf = new Map(rows.map((row) => [kind.read(row).id, row]));
  const [found, search] = useAccountFilter(rows.map(kind.read), kind.search);
  const [shown, more] = useShowMore(found);
  const { ask, edit, boxes } = useAccountActions(kind, { onSaved, onDeleted });

  return (
    <div className="space-y-3">
      {search}
      {found.length === 0 ? (
        <div className="card"><EmptyState title={rows.length === 0 ? kind.none : "Nothing matches"} /></div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="phone-rows is-folding w-full text-left text-sm text-ink">
            <thead className="border-b border-line bg-surface-2 text-xs font-semibold text-muted">
              <tr>{["Name", "Contact", "Place", "Status", ...(kind === SCHOOLS ? ["School activity"] : []), "Actions"].map((name) => <th key={name} scope="col" className="px-4 py-3">{name}</th>)}</tr>
            </thead>
            <tbody>
              {shown.map((account) => {
                const active = canSignIn(account.status);
                const { label, tone } = accountState(account.status);
                return (
                  <tr key={account.id} className="border-b border-line align-top last:border-b-0">
                    <td data-cell="main" className="px-4 py-3">
                      <span className="block break-words font-semibold">{account.name}</span>
                      {account.sub && <span className="block text-muted">{account.sub}</span>}
                      {account.iemisNumber !== undefined && <span className="block break-words text-xs text-muted">IEMIS: {account.iemisNumber || "Not set"}</span>}
                      <span className="block text-muted md:hidden">{account.place}</span>
                      {account.unseen && <span className="block text-xs text-muted">{account.unseen}</span>}
                      {!active && <span className={`badge badge-${tone} mt-1 md:hidden`}>{label}</span>}
                      <RowToggle label={account.name} />
                    </td>
                    <td className="px-4 py-3">
                      {account.person && <span className="block">{account.person}</span>}
                      <span className="block">{account.phone ? <PhoneLink phone={account.phone} /> : <span className="badge badge-danger">Phone missing</span>}</span>
                      <span className="block"><EmailLink email={account.email} /></span>
                    </td>
                    <td className="px-4 py-3 max-md:hidden">{account.place}</td>
                    <td className="px-4 py-3 max-md:hidden"><span className={`badge badge-${tone}`}>{label}</span></td>
                    {kind === SCHOOLS && <td className="px-4 py-3"><SchoolActivity signals={support?.[account.id]} loaded={Boolean(support)} onOpen={() => setSelectedSchool(account)} /></td>}
                    <td data-cell="actions" className="px-4 py-3">
                      <div className="grid w-full grid-cols-2 gap-2 whitespace-nowrap md:w-80">
                        <button type="button" onClick={() => ask("RESET", account)} className="btn btn-secondary btn-sm"><KeyRound aria-hidden /> Reset password</button>
                        <button type="button" onClick={() => edit(rowOf.get(account.id))} className="btn btn-secondary btn-sm"><SquarePen aria-hidden /> Edit details</button>
                        <button type="button" onClick={() => ask(active ? "DEACTIVATE" : "ACTIVATE", account)} className={`btn btn-sm ${active ? "btn-soft-danger" : "btn-soft"}`}>
                          {active ? <ToggleRight aria-hidden /> : <ToggleLeft aria-hidden />} {active ? "Deactivate" : "Activate"}
                        </button>
                        {kind.canHide && active && (
                          <button type="button" onClick={() => ask(account.hidden ? "SHOW" : "HIDE", account)} className="btn btn-secondary btn-sm">
                            {account.hidden ? <Eye aria-hidden /> : <EyeOff aria-hidden />} {account.hidden ? "Show to public" : "Hide from public"}
                          </button>
                        )}
                        <button type="button" onClick={() => ask("DELETE", account)} className="btn btn-danger btn-sm"><Trash2 aria-hidden /> Delete</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {more}
      {boxes}
      {selectedSchool && <SchoolSupport school={selectedSchool} summary={support?.[selectedSchool.id]} onClose={() => setSelectedSchool(null)} onSaved={onSupportSaved} />}
    </div>
  );
}

/** When the school was last here, and what waits for Praavyo. A tap opens its support box. */
function SchoolActivity({ signals, loaded, onOpen }) {
  const waiting = [
    signals?.cases?.count > 0 && plural(signals.cases.count, "open follow-up"),
    signals?.feedback?.count > 0 && `${signals.feedback.count} new feedback`,
  ].filter(Boolean);
  return (
    <button type="button" className="text-left text-sm underline" onClick={onOpen}>
      {!loaded ? "Support" : (
        <>
          <span className="block">{signals?.visits?.recent ? "Here in the last 5 minutes" : signals?.visits?.lastActivity ? <>Last here <AppDate value={signals.visits.lastActivity} /></> : "Nobody here for 30 days"}</span>
          <span className="block">{signals?.signins?.lastSignIn ? <>School signed in <AppDate value={signals.signins.lastSignIn} /></> : "School never signed in"}</span>
          {waiting.length > 0 && <span className="block font-semibold">{waiting.join(", ")}</span>}
        </>
      )}
    </button>
  );
}
