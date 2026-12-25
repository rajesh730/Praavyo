"use client";

import { useEffect, useState } from "react";
import LoadingState from "@/components/ui/LoadingState";
import AlertBanner from "@/components/ui/AlertBanner";
import { SCHOOLS } from "@/lib/admin/accounts";
import { sendJson } from "@/lib/client/sendJson";
import AccountManager from "./AccountManager";
import ApprovalsPanel from "./ApprovalsPanel";

/** The schools in Super Admin: `asking`, the ones that want to join, with what else waits for a yes; or else all the others. */
export default function SchoolAccounts({ asking = false }) {
  const [schools, setSchools] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    sendJson("GET", "/api/schools/list")
      .then((reply) => live && setSchools(reply.schools || []))
      .catch((failure) => live && setError(failure.message));
    return () => { live = false; };
  }, []);

  const change = {
    onSaved: (id, saved) => setSchools((current) => current.map((school) => (String(school._id) === id ? { ...school, ...saved } : school))),
    onDeleted: (id) => setSchools((current) => current.filter((school) => String(school._id) !== id)),
  };
  if (!schools && !error) return <LoadingState title="Loading schools" message="" />;
  return (
    <div className="space-y-4">
      {error && <AlertBanner type="error" title="The schools could not be loaded" message={error} />}
      {asking
        ? <ApprovalsPanel schools={(schools || []).filter(({ status }) => status === "PENDING")} {...change} />
        : schools && <AccountManager kind={SCHOOLS} rows={schools.filter(({ status }) => status !== "PENDING")} {...change} />}
    </div>
  );
}
