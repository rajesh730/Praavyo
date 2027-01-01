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
  const [support, setSupport] = useState(null);
  const [supportError, setSupportError] = useState("");
  const [supportRefresh, setSupportRefresh] = useState(0);

  useEffect(() => {
    let live = true;
    sendJson("GET", "/api/schools/list")
      .then((reply) => live && setSchools(reply.schools || []))
      .catch((failure) => live && setError(failure.message));
    return () => { live = false; };
  }, []);

  useEffect(() => {
    if (asking) return undefined;
    let live = true;
    const load = () => sendJson("GET", "/api/admin/school-support")
      .then((reply) => { if (live) { setSupport(reply.data); setSupportError(""); } })
      .catch(() => { if (live) { setSupport(null); setSupportError("School activity could not be loaded."); } });
    load();
    const timer = setInterval(load, 120000);
    return () => { live = false; clearInterval(timer); };
  }, [asking, supportRefresh]);

  const change = {
    onSaved: (id, saved) => setSchools((current) => current.map((school) => (String(school._id) === id ? { ...school, ...saved } : school))),
    onDeleted: (id) => setSchools((current) => current.filter((school) => String(school._id) !== id)),
  };
  if (!schools && !error) return <LoadingState title="Loading schools" message="" />;
  return (
    <div className="space-y-4">
      {error && <AlertBanner type="error" title="The schools could not be loaded" message={error} />}
      {supportError && <AlertBanner type="error" title={supportError} />}
      {asking
        ? <ApprovalsPanel schools={(schools || []).filter(({ status }) => status === "PENDING")} {...change} />
        : schools && <AccountManager kind={SCHOOLS} rows={schools.filter(({ status }) => status !== "PENDING")} support={support} onSupportSaved={() => setSupportRefresh((value) => value + 1)} {...change} />}
    </div>
  );
}
