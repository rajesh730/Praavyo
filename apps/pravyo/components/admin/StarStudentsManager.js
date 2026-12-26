"use client";

import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { useNotification } from "@/components/notifications/NotificationSystem";
import EmptyState from "@/components/shared/EmptyState";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import PageHeader from "@/components/ui/PageHeader";
import { sendJson } from "@/lib/client/sendJson";

export function StarRow({ student, button, busy = false, onPress }) {
  const about = [student.label, student.grade, student.schoolName].filter(Boolean).join("\u00a0· ");
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm font-semibold text-ink">{student.name}</span>
        <span className="block break-words text-xs text-muted">{about}</span>
        {student.title && <span className="mt-0.5 block break-words text-sm text-ink">{student.title}</span>}
      </span>
      <button type="button" disabled={busy} onClick={onPress} aria-label={`${button} ${student.name}`} className="btn btn-secondary btn-sm shrink-0">{button}</button>
    </li>
  );
}

/** Who the home page praises now. Chosen by itself; Super Admin can only take a student out, or let them back in. */
export default function StarStudentsManager() {
  const { success, error: failed } = useNotification();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    sendJson("GET", "/api/admin/star-students").then((reply) => setData(reply.data), (reason) => setError(reason.message));
  }, []);

  const change = async ({ id }, hidden) => {
    setBusyId(id);
    try {
      const reply = await sendJson("POST", "/api/admin/star-students", { studentId: id, hidden });
      setData(reply.data);
      success(reply.message);
    } catch (reason) {
      failed(reason.message);
    } finally {
      setBusyId("");
    }
  };

  const list = (students, button, hidden) => (
    <ul className="card m-0 list-none divide-y divide-line overflow-hidden p-0">
      {students.map((student) => <StarRow key={student.id} student={student} button={button} busy={busyId === student.id} onPress={() => change(student, hidden)} />)}
    </ul>
  );

  return (
    <div className="space-y-4">
      <PageHeader title="Star Students" />
      {error && <AlertBanner type="error" message={error} />}
      {!data && !error && <LoadingState title="Loading students" message="" />}
      {data && (data.shown.length > 0
        ? list(data.shown, "Hide", true)
        : <div className="card"><EmptyState icon={Star} title="Nobody is on the home page yet" /></div>)}
      {data?.hidden.length > 0 && <section><h2 className="mb-2">Hidden</h2>{list(data.hidden, "Show again", false)}</section>}
    </div>
  );
}
