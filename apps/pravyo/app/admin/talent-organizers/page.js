"use client";

import { readJson } from "@/lib/client/readJson";
import PhoneFilters from "@/components/common/PhoneFilters";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import DashboardLayout from "@/components/layout/DashboardLayout";
import AlertBanner from "@/components/ui/AlertBanner";
import AddedTalentsPanel from "@/components/admin/AddedTalentsPanel";

function statusClass(status) {
  return ["APPROVED", "SUBSCRIBED"].includes(status)
    ? "badge badge-success"
    : "badge badge-warning";
}

function locationOf(row) {
  return [row.municipality, row.district, row.province].filter(Boolean).join(", ") || "Not provided";
}

export default function TalentOrganizersPage() {
  const [rows, setRows] = useState([]);
  const [applications, setApplications] = useState([]);
  const [search, setSearch] = useState("");
  const [province, setProvince] = useState("All Provinces");
  const [district, setDistrict] = useState("All Districts");
  const [editForm, setEditForm] = useState({});
  const [editingId, setEditingId] = useState("");
  const [reviewingId, setReviewingId] = useState("");
  const [reviewPassword, setReviewPassword] = useState("");
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [organizersResponse, applicationsResponse] = await Promise.all([
        fetch("/api/admin/talent-organizers", { cache: "no-store" }),
        fetch("/api/admin/talent-organizer-applications", { cache: "no-store" }),
      ]);
      const [organizersPayload, applicationsPayload] = await Promise.all([
        readJson(organizersResponse),
        readJson(applicationsResponse),
      ]);
      if (!organizersResponse.ok) throw new Error(organizersPayload.message || "Could not load organiser accounts.");
      if (!applicationsResponse.ok) throw new Error(applicationsPayload.message || "Could not load organiser applications.");
      setRows(organizersPayload.data?.organisers || []);
      setApplications(applicationsPayload.data?.applications || []);
    } catch (error) {
      setMessage({ type: "error", message: error.message || "Could not load organiser records." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Initial data loading intentionally hydrates the table from the API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  const provinces = useMemo(() => ["All Provinces", ...new Set(rows.map((row) => row.province).filter(Boolean).sort())], [rows]);
  const districts = useMemo(() => {
    const source = province === "All Provinces" ? rows : rows.filter((row) => row.province === province);
    return ["All Districts", ...new Set(source.map((row) => row.district).filter(Boolean).sort())];
  }, [province, rows]);
  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter((row) => {
      const searchable = [row.organizationName, row.organizationType, row.name, row.email, row.phone, row.province, row.district, row.municipality, row.status].join(" ").toLowerCase();
      return (!query || searchable.includes(query)) &&
        (province === "All Provinces" || row.province === province) &&
        (district === "All Districts" || row.district === district);
    });
  }, [district, province, rows, search]);

  const reviewApplication = async (id, decision) => {
    setBusyId(id);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/talent-organizer-applications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, password: reviewPassword }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Could not review application.");
      setMessage({ type: "success", message: payload.message || "Application reviewed." });
      setReviewingId("");
      setReviewPassword("");
      await load();
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setBusyId("");
    }
  };

  const startEdit = (row) => {
    setEditingId(row.id);
    setEditForm({
      name: row.name || "",
      organizationName: row.organizationName || "",
      organizationType: row.organizationType || "",
      phone: row.phone || "",
      province: row.province || "",
      district: row.district || "",
      municipality: row.municipality || "",
      website: row.website || "",
    });
  };

  const saveEdit = async (event, row) => {
    event.preventDefault();
    setBusyId(row.id);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/talent-organizers/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Could not update organiser.");
      setMessage({ type: "success", message: "Organiser details updated." });
      setEditingId("");
      await load();
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setBusyId("");
    }
  };

  const resetPassword = async (row) => {
    if (!window.confirm(`Reset ${row.organizationName || "this organiser"}'s password to password@123?`)) return;
    setBusyId(row.id);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/talent-organizers/${row.id}/password`, { method: "POST" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Could not reset organiser password.");
      setMessage({ type: "success", message: `${row.organizationName || "Organiser"}'s password is now password@123.` });
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setBusyId("");
    }
  };

  const toggleStatus = async (row) => {
    const active = ["APPROVED", "SUBSCRIBED"].includes(row.status);
    const nextStatus = active ? "UNSUBSCRIBED" : "APPROVED";
    if (active && !window.confirm(`Deactivate ${row.organizationName || "this organiser"}? They will not be able to sign in.`)) return;
    setBusyId(row.id);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/talent-organizers/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Could not update organiser status.");
      setMessage({ type: "success", message: active ? "Organiser deactivated." : "Organiser activated." });
      await load();
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setBusyId("");
    }
  };

  const deleteOrganizer = async (row) => {
    if (!window.confirm(`Delete ${row.organizationName || "this organiser"} permanently? This is allowed only when there is no linked history.`)) return;
    setBusyId(row.id);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/talent-organizers/${row.id}`, { method: "DELETE" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Could not delete organiser.");
      setMessage({ type: "success", message: "Organiser account deleted." });
      await load();
    } catch (error) {
      setMessage({ type: "error", message: error.message });
    } finally {
      setBusyId("");
    }
  };

  return (
    <DashboardLayout>
      <main className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div><h1 className="font-semibold text-ink">Talent Organisers</h1><p className="mt-1 text-sm text-muted">Organisations that can run events across schools.</p></div>
          <Link href="/organizer/apply" className="btn btn-secondary">View registration page</Link>
        </div>

        {message && <AlertBanner type={message.type} message={message.message} />}

        <section className="card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-line p-4 lg:flex-row lg:items-end">
            <label className="block min-w-0 flex-1"><span className="mb-1.5 block text-2xs font-semibold text-muted">Search organiser</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search organisation, contact, email, phone, status, or location..." className="input w-full" /></label>
            <PhoneFilters active={(province !== "All Provinces" ? 1 : 0) + (district !== "All Districts" ? 1 : 0)}>
            <label className="block min-w-0 lg:w-56"><span className="mb-1.5 block text-2xs font-semibold text-muted">Province</span><select value={province} onChange={(event) => { setProvince(event.target.value); setDistrict("All Districts"); }} className="input w-full">{provinces.map((value) => <option key={value}>{value}</option>)}</select></label>
            <label className="block min-w-0 lg:w-56"><span className="mb-1.5 block text-2xs font-semibold text-muted">District</span><select value={district} onChange={(event) => setDistrict(event.target.value)} className="input w-full">{districts.map((value) => <option key={value}>{value}</option>)}</select></label>
            {(search || province !== "All Provinces" || district !== "All Districts") && <button type="button" onClick={() => { setSearch(""); setProvince("All Provinces"); setDistrict("All Districts"); }} className="btn btn-secondary">Clear</button>}
            </PhoneFilters>
          </div>
          <div className="overflow-x-auto">
            <table className="phone-rows w-full min-w-[980px] text-left text-sm text-ink">
              <thead className="bg-surface text-xs text-subtle"><tr><th className="p-3">Organisation</th><th className="p-3">Contact</th><th className="p-3">Email</th><th className="p-3">Phone</th><th className="p-3">Location</th><th className="p-3">Status</th><th className="p-3">Support</th><th className="p-3">Account</th></tr></thead>
              <tbody>
                {filteredRows.map((row) => {
                  const active = ["APPROVED", "SUBSCRIBED"].includes(row.status);
                  return <tr key={row.id} className="border-b border-line hover:bg-surface-2"><td data-cell="main" className="p-3 font-medium">{row.organizationName || "Unnamed organisation"}<span className="mt-1 block text-xs font-normal text-muted">{row.organizationType || "Organisation"}</span></td><td data-label="Contact" className="p-3">{row.name || "-"}</td><td data-label="Email" className="break-all p-3">{row.email}</td><td data-label="Phone" className="p-3">{row.phone || <span className="font-semibold text-danger">Missing</span>}</td><td data-label="Location" className="p-3">{locationOf(row)}</td><td data-cell="side" className="p-3"><span className={statusClass(row.status)}>{row.status}</span></td><td className="p-3"><button type="button" onClick={() => resetPassword(row)} disabled={busyId === row.id} className="btn btn-secondary btn-sm">Reset password</button></td><td data-cell="actions" className="p-3"><div className="flex flex-nowrap items-center gap-2 whitespace-nowrap"><button type="button" onClick={() => toggleStatus(row)} disabled={busyId === row.id} className={active ? "btn btn-soft-danger btn-sm" : "btn btn-secondary btn-sm"}>{active ? "Deactivate" : "Activate"}</button><button type="button" onClick={() => startEdit(row)} className="btn btn-secondary btn-sm">Edit details</button><button type="button" onClick={() => deleteOrganizer(row)} disabled={busyId === row.id} className="btn btn-soft-danger btn-sm">Delete</button></div></td></tr>;
                })}
              </tbody>
            </table>
            {!loading && filteredRows.length === 0 && <p className="p-5 text-sm text-muted">No organisers match your search.</p>}
            {loading && <p className="p-5 text-sm text-muted">Loading organisers...</p>}
          </div>
        </section>

        {editingId && <section className="card p-5"><h2 className="font-semibold text-ink">Edit organiser details</h2><p className="mt-1 text-sm text-muted">Company phone is required before saving or activating an organiser.</p><form onSubmit={(event) => saveEdit(event, rows.find((row) => row.id === editingId))} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[["name", "Contact name", true], ["organizationName", "Organisation name", true], ["organizationType", "Type", false], ["phone", "Company phone", true], ["province", "Province", false], ["district", "District", false], ["municipality", "Municipality", false], ["website", "Website", false]].map(([key, label, required]) => <label key={key} className="text-sm font-semibold text-ink">{label}<input className="input mt-1 w-full" type={key === "website" ? "url" : "text"} value={editForm[key] || ""} onChange={(event) => setEditForm((current) => ({ ...current, [key]: event.target.value }))} required={required} /></label>)}<div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4"><button type="submit" className="btn btn-primary" disabled={busyId === editingId}>{busyId === editingId ? "Saving..." : "Save details"}</button><button type="button" className="btn btn-secondary" onClick={() => setEditingId("")}>Cancel</button></div></form></section>}

        <section className="card overflow-hidden">
          <div className="border-b border-line p-4"><h2 className="font-semibold text-ink">Pending organiser applications</h2><p className="mt-1 text-sm text-muted">Review the organisation details before creating an approved account. Website and registration evidence are optional.</p></div>
          {applications.length === 0 ? <p className="p-4 text-sm text-muted">No pending applications.</p> : <div className="divide-y divide-line">{applications.map((application) => <div key={application.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between"><div><p className="font-semibold text-ink">{application.organizationName} <span className="font-normal text-muted">({application.organizationType})</span></p><p className="text-sm text-muted">{application.contactName} · {application.email} · {application.phone} · {application.district}</p><p className="mt-1 text-sm text-body">{application.purpose}</p><p className="mt-1 text-xs text-muted">Interests: {application.interests.map((item) => item.item).join(", ")}</p></div>{reviewingId === application.id ? <div className="flex flex-wrap items-end gap-2"><label className="text-sm font-semibold text-ink">Temporary password<input className="input mt-1 w-56" type="password" value={reviewPassword} onChange={(event) => setReviewPassword(event.target.value)} placeholder="Blank = password@123" /></label><button type="button" className="btn btn-primary btn-sm" disabled={busyId === application.id} onClick={() => reviewApplication(application.id, "APPROVE")}>Approve</button><button type="button" className="btn btn-secondary btn-sm" disabled={busyId === application.id} onClick={() => reviewApplication(application.id, "DECLINE")}>Decline</button></div> : <button type="button" className="btn btn-secondary btn-sm self-start" onClick={() => setReviewingId(application.id)}>Review application</button>}</div>)}</div>}
        </section>

        <AddedTalentsPanel />
      </main>
    </DashboardLayout>
  );
}
