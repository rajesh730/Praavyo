"use client";
/* eslint-disable react-hooks/set-state-in-effect -- this effect starts async notice delivery data loading. */

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { askConfirm } from "@pravyo/ui/dialogs";
import DashboardLayout from "@/components/layout/DashboardLayout";
import NoticeDelivery, { sendAgainQuestion } from "@/components/notices/NoticeDelivery";
import AlertBanner from "@/components/ui/AlertBanner";
import { readJson } from "@/lib/client/readJson";

/** Who has read a notice, and the families to tell by phone or paper. */
export default function NoticeDeliveryPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const [busyKey, setBusyKey] = useState("");

  const call = useCallback(async (options) => {
    const response = await fetch(`/api/school/notices/${id}/delivery`, { cache: "no-store", ...options });
    const json = await readJson(response);
    if (!response.ok) throw new Error(json.message || "Could not load this notice");
    return json.data;
  }, [id]);

  const load = useCallback(async () => {
    try {
      setData(await call());
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    }
  }, [call]);

  useEffect(() => { load(); }, [load]);

  const sendAgain = async () => {
    if (!(await askConfirm(sendAgainQuestion(data.metrics)))) return;
    setBusy(true);
    setMessage(null);
    try {
      await call({ method: "POST" });
      setMessage({ type: "success", message: "The notice was sent again." });
      await load();
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setBusy(false);
    }
  };

  const paperGiven = async ({ receiptKey, parentId, studentId }) => {
    setBusyKey(receiptKey);
    setMessage(null);
    try {
      await call({
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "PAPER_DELIVERED", parentId, studentId }),
      });
      await load();
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setBusyKey("");
    }
  };

  return (
    <DashboardLayout>
      {message && <div className="no-print mx-auto mb-4 max-w-3xl"><AlertBanner type={message.type} message={message.message} /></div>}
      {data ? (
        <NoticeDelivery {...data} busy={busy} busyKey={busyKey} onSend={sendAgain} onPaper={paperGiven} />
      ) : !message && (
        <div className="mx-auto h-64 max-w-3xl animate-pulse rounded-card bg-surface-2" />
      )}
    </DashboardLayout>
  );
}
