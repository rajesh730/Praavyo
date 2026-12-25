"use client";

import { useCallback, useEffect, useState } from "react";
import AccountManager from "@/components/admin/AccountManager";
import AddedTalentsPanel from "@/components/admin/AddedTalentsPanel";
import OrganizerApplications from "@/components/admin/OrganizerApplications";
import DashboardLayout from "@/components/layout/DashboardLayout";
import PublicShareButton from "@/components/public/PublicShareButton";
import AlertBanner from "@/components/ui/AlertBanner";
import LoadingState from "@/components/ui/LoadingState";
import PageHeader from "@/components/ui/PageHeader";
import { ORGANIZERS } from "@/lib/admin/accounts";
import { sendJson } from "@/lib/client/sendJson";

/** Organisations in Super Admin: those that ask to join, their accounts, and the talents they added. */
export default function TalentOrganizersPage() {
  const [organizers, setOrganizers] = useState(null);
  const [applications, setApplications] = useState([]);
  const [message, setMessage] = useState(null);

  const load = useCallback(() => Promise.all([
    sendJson("GET", "/api/admin/talent-organizers"),
    sendJson("GET", "/api/admin/talent-organizer-applications"),
  ]).then(([accounts, asking]) => {
    setOrganizers(accounts.data?.organisers || []);
    setApplications(asking.data?.applications || []);
  }).catch((failure) => setMessage({ type: "error", message: failure.message })), []);

  useEffect(() => { load(); }, [load]);

  return (
    <DashboardLayout>
      <PageHeader
        title="Talent Organisers"
        action={<PublicShareButton href="/organizer/apply" label="Copy registration link" className="btn btn-secondary" />}
      />
      <div className="space-y-6">
        {message && <AlertBanner type={message.type} message={message.message} />}
        <OrganizerApplications
          applications={applications}
          onReviewed={(id, text) => {
            setApplications((current) => current.filter((application) => application.id !== id));
            setMessage({ type: "success", message: text });
            load();
          }}
        />
        {organizers ? (
          <AccountManager
            kind={ORGANIZERS}
            rows={organizers}
            onSaved={(id, saved) => setOrganizers((current) => current.map((row) => (row.id === id ? { ...row, ...saved } : row)))}
            onDeleted={(id) => setOrganizers((current) => current.filter((row) => row.id !== id))}
          />
        ) : !message && <LoadingState title="Loading organisers" message="" />}
        <AddedTalentsPanel />
      </div>
    </DashboardLayout>
  );
}
