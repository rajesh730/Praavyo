"use client";

import { useEffect, useState } from "react";
import { CircleCheck, Copy, MailWarning, MonitorX, ServerCrash } from "lucide-react";
import ListTabs from "@pravyo/ui/listTabs";
import useShowMore from "@pravyo/ui/showMore";
import AppDate from "@/components/common/AppDate";
import { useNotification } from "@/components/notifications/NotificationSystem";
import EmptyState from "@/components/shared/EmptyState";
import Modal from "@/components/shared/Modal";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import PageHeader from "@/components/ui/PageHeader";
import { sendJson } from "@/lib/client/sendJson";
import { FAULT_KINDS, faultMeaning, faultReport } from "@/lib/faults/faultText";
import { plural } from "@/lib/shared/plural";

const ADDRESS = "/api/admin/faults";
const ICONS = { EMAIL: MailWarning, SCREEN: MonitorX, SERVER: ServerCrash };

export function FaultRow({ fault, onOpen }) {
  const Icon = ICONS[fault.kind];
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex w-full items-start gap-3 px-4 py-3 text-left">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${fault.fixedAt ? "bg-success-soft text-success" : "bg-danger-soft text-danger"}`}><Icon aria-hidden size={18} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">{FAULT_KINDS[fault.kind]}</span>
          <span className="block text-sm text-ink [overflow-wrap:anywhere]">{fault.about || fault.where || fault.message}</span>
          <span className="block text-xs text-muted">{plural(fault.count, "time")}{"\u00a0· last "}<AppDate value={fault.lastAt} /></span>
        </span>
      </button>
    </li>
  );
}

/** Everything known about one fault. */
export function FaultDetails({ fault }) {
  const meaning = faultMeaning(fault);
  const facts = [
    ["Email address", fault.about],
    ["Where", fault.where],
    ["Error", fault.message],
    ["Happened", plural(fault.count, "time")],
    ["First time", <AppDate key="first" value={fault.firstAt} />],
    ["Last time", <AppDate key="last" value={fault.lastAt} />],
  ].filter(([, value]) => value);
  return (
    <div className="space-y-4">
      {meaning && <p className="font-semibold text-ink">{meaning}</p>}
      <dl className="m-0 space-y-3">
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt className="text-xs text-muted">{name}</dt>
            <dd className="m-0 text-sm text-ink [overflow-wrap:anywhere]">{value}</dd>
          </div>
        ))}
      </dl>
      {fault.detail && <pre className="m-0 whitespace-pre-wrap rounded-card bg-surface-2 p-3 text-xs text-muted [overflow-wrap:anywhere]">{fault.detail}</pre>}
    </div>
  );
}

/** Super Admin: every fault Praavyo noticed by itself. */
export default function FaultReport() {
  const { success, error: failed } = useNotification();
  const [faults, setFaults] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState("open");
  const [chosen, setChosen] = useState(null);
  const [rows, more] = useShowMore(faults?.[tab] || []);

  useEffect(() => {
    sendJson("GET", ADDRESS).then((reply) => setFaults(reply.data), (reason) => setError(reason.message));
  }, []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(faultReport(faults.open));
      success("Report copied");
    } catch {
      failed("Your browser did not allow copying");
    }
  };
  const mark = async () => {
    setBusy(true);
    try {
      const reply = await sendJson("POST", ADDRESS, { id: chosen.id, fixed: !chosen.fixedAt });
      setFaults(reply.data);
      setChosen(null);
      success(reply.message);
    } catch (reason) {
      failed(reason.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Fault Report" action={faults?.open.length > 0 && <button type="button" onClick={copy} className="btn btn-secondary"><Copy aria-hidden /> Copy report</button>} />
      {error && <AlertBanner type="error" message={error} />}
      {!faults && !error && <LoadingState title="Loading faults" message="" />}
      {faults && (
        <>
          <ListTabs label="Faults" active={tab} onChange={setTab} tabs={[{ key: "open", label: "Open", count: faults.open.length }, { key: "fixed", label: "Fixed", count: faults.fixed.length }]} />
          {rows.length > 0
            ? <ul className="card m-0 list-none divide-y divide-line p-0">{rows.map((fault) => <FaultRow key={fault.id} fault={fault} onOpen={() => setChosen(fault)} />)}</ul>
            : <div className="card"><EmptyState icon={CircleCheck} title={tab === "open" ? "No open faults" : "Nothing marked as fixed yet"} /></div>}
          {more}
        </>
      )}
      {chosen && (
        <Modal title={FAULT_KINDS[chosen.kind]} size="md" onClose={() => setChosen(null)} footer={<button type="button" disabled={busy} onClick={mark} className="btn btn-primary">{chosen.fixedAt ? "Open again" : "Mark as fixed"}</button>}>
          <FaultDetails fault={chosen} />
        </Modal>
      )}
    </div>
  );
}
