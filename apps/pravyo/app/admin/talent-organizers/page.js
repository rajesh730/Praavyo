"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import DashboardLayout from "@/components/DashboardLayout";
import AlertBanner from "@/components/ui/AlertBanner";

function statusClass(status) {
  if (status === "APPROVED") return "badge badge-success";
  if (status === "UNSUBSCRIBED" || status === "REJECTED") return "badge badge-warning";
  return "badge";
}

export default function TalentOrganizersPage() {
  const [rows, setRows] = useState([]);
  const [applications, setApplications] = useState([]);
  const [editForm, setEditForm] = useState({});
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState("");
  const [reviewPassword, setReviewPassword] = useState("");
  const [resettingId, setResettingId] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const [editingId, setEditingId] = useState("");

  const load = () =>
    Promise.all([
      fetch("/api/admin/talent-organizers", { cache: "no-store" }),
      fetch("/api/admin/talent-organizer-applications", { cache: "no-store" }),
    ])
      .then(async ([organizersRes, applicationsRes]) => {
        const [organizersPayload, applicationsPayload] = await Promise.all([
          organizersRes.json(),
          applicationsRes.json(),
        ]);
        setRows(organizersPayload.data?.organisers || []);
        setApplications(applicationsPayload.data?.applications || []);
      })
      .catch(() => setMessage({ type: "error", message: "Could not load organiser records." }))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  const reviewApplication = async (id, decision) => {
    setMessage(null);
    const res = await fetch("/api/admin/talent-organizer-applications/" + id, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, password: reviewPassword }),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      setMessage({ type: "error", message: payload.message || "Could not review application." });
      return;
    }
    setMessage({ type: "success", message: payload.message || "Application reviewed." });
    setReviewing("");
    setReviewPassword("");
    load();
  };

  const resetPassword = async (organizer) => {
    if (
      !window.confirm(
        "Reset " + (organizer.organizationName || "this organiser") + "'s password to password@123? Their current password will stop working."
      )
    ) {
      return;
    }
    setResettingId(organizer.id);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/talent-organizers/" + organizer.id + "/password", {
        method: "POST",
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || "Could not reset organiser password.");
      setMessage({
        type: "success",
        message: (organizer.organizationName || "Organiser") + "'s password is now password@123. Ask them to change it in Settings.",
      });
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setResettingId("");
    }
  };

  const startEdit = (row) => {
    setEditingId(row.id);
    setEditForm({
      name: row.name || "",
      organizationName: row.organizationName || "",
      organizationType: row.organizationType || "",
      email: row.email || "",
      phone: row.phone || "",
      province: row.province || "",
      district: row.district || "",
      municipality: row.municipality || "",
      website: row.website || "",
    });
  };

  const saveEdit = async (event, row) => {
    event.preventDefault();
    setUpdatingId(row.id);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/talent-organizers/" + row.id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || "Could not update organiser.");
      setMessage({ type: "success", message: "Organiser company information updated." });
      setEditingId("");
      load();
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setUpdatingId("");
    }
  };

  const updateStatus = async (row) => {
    const nextStatus = row.status === "APPROVED" ? "UNSUBSCRIBED" : "APPROVED";
    if (
      nextStatus === "UNSUBSCRIBED" &&
      !window.confirm("Deactivate " + (row.organizationName || "this organiser") + "? They will not be able to sign in.")
    ) {
      return;
    }
    setUpdatingId(row.id);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/talent-organizers/" + row.id, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || "Could not update organiser status.");
      setMessage({
        type: "success",
        message: nextStatus === "APPROVED" ? "Organiser activated." : "Organiser deactivated.",
      });
      load();
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setUpdatingId("");
    }
  };

  const deleteOrganizer = async (row) => {
    if (
      !window.confirm(
        "Delete " + (row.organizationName || "this organiser") + " permanently? This is allowed only when it has no linked events, requests, or training records."
      )
    ) {
      return;
    }
    setDeletingId(row.id);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/talent-organizers/" + row.id, { method: "DELETE" });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.message || "Could not delete organiser.");
      setMessage({ type: "success", message: "Organiser account deleted." });
      load();
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setDeletingId("");
    }
  };

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-6xl space-y-5">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Talent organisers</h1>
          <p className="mt-1 text-sm text-muted">
            Manage verified company and organisation accounts. A phone number is required before an organiser can use the account.
          </p>
        </div>
        {message && <AlertBanner type={message.type} message={message.message} />}

        <section className="card border-brand/20 bg-brand-soft p-5">
          <h2 className="font-semibold text-ink">Organisation registration</h2>
          <p className="mt-1 max-w-3xl text-sm text-muted">
            External organisations apply from the public registration page. Super Admin reviews the application and creates the account only after approval. Do not create organisation accounts directly from this page.
          </p>
          <Link href="/organizer/apply" className="btn btn-primary mt-4 inline-flex">
            Open public application page
          </Link>
        </section>

        <section className="card overflow-hidden">
          <div className="border-b border-line p-4">
            <h2 className="font-semibold text-ink">Pending applications</h2>
            <p className="mt-1 text-sm text-muted">Website and registration evidence are optional during review.</p>
          </div>
          {applications.length === 0 ? (
            <p className="p-4 text-sm text-muted">No pending applications.</p>
          ) : (
            <div className="divide-y divide-line">
              {applications.map((row) => (
                <div key={row.id} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-ink">
                        {row.organizationName} <span className="font-normal text-muted">({row.organizationType})</span>
                      </p>
                      <p className="text-sm text-muted">
                        {row.contactName} · {row.email} · {row.phone} · {row.district}
                      </p>
                      <p className="mt-2 text-sm text-body">{row.purpose}</p>
                      <p className="mt-1 text-xs text-muted">
                        Interests: {row.interests.map((item) => item.item).join(", ")}
                      </p>
                      {(row.website || row.evidenceUrl) && (
                        <p className="mt-2 flex flex-wrap gap-3 text-xs font-semibold text-brand">
                          {row.website && <a href={row.website} target="_blank" rel="noreferrer">Website</a>}
                          {row.evidenceUrl && <a href={row.evidenceUrl} target="_blank" rel="noreferrer">Evidence</a>}
                        </p>
                      )}
                    </div>
                    <span className="badge badge-warning">PENDING</span>
                  </div>
                  {reviewing === row.id ? (
                    <div className="flex flex-wrap items-end gap-2 rounded-card border border-line bg-surface-2 p-3">
                      <label className="text-sm font-semibold text-ink">
                        Temporary password
                        <input
                          className="input mt-1 w-64"
                          type="password"
                          value={reviewPassword}
                          onChange={(event) => setReviewPassword(event.target.value)}
                          placeholder="Leave blank for password@123"
                        />
                      </label>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => reviewApplication(row.id, "APPROVE")}>
                        Approve &amp; create account
                      </button>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => reviewApplication(row.id, "DECLINE")}>
                        Decline
                      </button>
                    </div>
                  ) : (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setReviewing(row.id)}>
                      Review application
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card overflow-hidden">
          <div className="border-b border-line p-4">
            <h2 className="font-semibold text-ink">Existing organiser accounts</h2>
            <p className="mt-1 text-sm text-muted">
              Edit company information, reset credentials, deactivate access, or delete an account with no linked history.
            </p>
          </div>
          {loading ? (
            <p className="p-4 text-sm text-muted">Loading…</p>
          ) : rows.length === 0 ? (
            <p className="p-4 text-sm text-muted">No organiser accounts yet.</p>
          ) : (
            <div className="divide-y divide-line">
              {rows.map((row) => (
                <div key={row.id} className="space-y-4 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-ink">{row.organizationName || "Unnamed organisation"}</p>
                      <p className="text-sm text-muted">{row.organizationType || "Organisation"} · {row.name || "No contact name"}</p>
                    </div>
                    <span className={statusClass(row.status)}>{row.status}</span>
                  </div>
                  <div className="grid gap-3 rounded-card border border-line bg-surface-2 p-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <div><p className="text-xs font-semibold uppercase tracking-wide text-muted">Login email</p><p className="mt-1 text-ink">{row.email}</p></div>
                    <div><p className="text-xs font-semibold uppercase tracking-wide text-muted">Company phone</p><p className="mt-1 text-ink">{row.phone || "Missing — account blocked"}</p></div>
                    <div><p className="text-xs font-semibold uppercase tracking-wide text-muted">Location</p><p className="mt-1 text-ink">{[row.municipality, row.district, row.province].filter(Boolean).join(", ") || "Not provided"}</p></div>
                    <div><p className="text-xs font-semibold uppercase tracking-wide text-muted">Website</p><p className="mt-1 text-ink">{row.website || "Not provided"}</p></div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => startEdit(row)}>Edit company information</button>
                    <button type="button" className="btn btn-secondary btn-sm" disabled={resettingId === row.id} onClick={() => resetPassword(row)}>
                      {resettingId === row.id ? "Resetting…" : "Reset password"}
                    </button>
                    <button type="button" className="btn btn-secondary btn-sm" disabled={updatingId === row.id} onClick={() => updateStatus(row)}>
                      {updatingId === row.id ? "Updating…" : row.status === "APPROVED" ? "Deactivate" : "Activate"}
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" disabled={deletingId === row.id} onClick={() => deleteOrganizer(row)}>
                      {deletingId === row.id ? "Deleting…" : "Delete"}
                    </button>
                  </div>
                  {editingId === row.id && (
                    <form onSubmit={(event) => saveEdit(event, row)} className="grid gap-3 rounded-card border border-brand/30 bg-surface-2 p-4 sm:grid-cols-2 lg:grid-cols-3">
                      {[
                        ["name", "Contact name"],
                        ["organizationName", "Organisation name"],
                        ["organizationType", "Type"],
                        ["phone", "Company phone"],
                        ["province", "Province"],
                        ["district", "District"],
                        ["municipality", "Municipality"],
                        ["website", "Website"],
                      ].map(([key, label]) => (
                        <label key={key} className="text-sm font-semibold text-ink">
                          {label}
                          <input
                            className="input mt-1 w-full"
                            type={key === "website" ? "url" : "text"}
                            value={editForm[key]}
                            onChange={(event) => setEditForm((old) => ({ ...old, [key]: event.target.value }))}
                            required={["name", "organizationName", "phone"].includes(key)}
                          />
                        </label>
                      ))}
                      <div className="flex items-end gap-2 lg:col-span-3">
                        <button type="submit" className="btn btn-primary btn-sm" disabled={updatingId === row.id}>{updatingId === row.id ? "Saving…" : "Save changes"}</button>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditingId("")}>Cancel</button>
                      </div>
                    </form>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
