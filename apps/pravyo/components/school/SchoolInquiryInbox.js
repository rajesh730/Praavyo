"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Inbox, Download } from "lucide-react";
import ListTabs from "@pravyo/ui/listTabs";
import useShowMore from "@pravyo/ui/showMore";
import PublicShareButton from "@/components/public/PublicShareButton";
import EmptyState from "@/components/shared/EmptyState";
import ListSearch from "@/components/shared/ListSearch";
import AlertBanner from "@/components/ui/AlertBanner";
import { InquiryRow, inquiryFilters, inquiryTabs } from "@/components/school/InquiryRow";
import { INQUIRY_EVENT } from "@/components/school/SchoolInquiryAlert";
import { reloadWorkIndicators } from "@/lib/client/workIndicatorsStore";
import { useSession } from "next-auth/react";
import { useSearchParams } from "next/navigation";

/**
 * Inquiries — questions and admission applications from people who are not
 * signed in, sent from the school's Praavyo profile or from its own website
 * (Website API), laid out like the notices. Opening one marks it read;
 * replies go out by phone or email.
 */
// Fewer than this are found faster by looking than by searching.
const FEW = 5;
/** A filter named in the address: `?type=ADMISSION`, `?source=WEBSITE`. */
const asked = (searchParams, name, allowed) => {
  const value = String(searchParams?.get(name) || "").toUpperCase();
  return allowed.includes(value) ? value : "";
};

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** The listed inquiries as a CSV file (opens in Excel / Google Sheets). */
function downloadCsv(rows) {
  const header = [
    "Date", "Source", "Type", "Status", "Name / guardian", "Phone", "Email", "Subject",
    "Student", "Grade", "Date of birth", "Gender", "Previous school", "Relation", "Address",
    "Academic year", "For", "Message",
  ];
  const lines = rows.map((row) =>
    [
      new Date(row.createdAt).toISOString().slice(0, 16).replace("T", " "),
      row.source === "WEBSITE" ? "Website" : "Praavyo",
      row.type === "ADMISSION" ? "Admission" : "General",
      row.status,
      row.name,
      row.phone,
      row.email,
      row.subject,
      row.admission?.studentName,
      row.admission?.grade,
      row.admission?.dateOfBirth,
      row.admission?.gender,
      row.admission?.previousSchool,
      row.admission?.guardianRelation,
      row.admission?.address,
      row.admission?.academicYear,
      row.type === "ADMISSION" ? (row.admission?.forNextYear ? "Next year" : "This year") : "",
      row.message,
    ]
      .map(csvCell)
      .join(",")
  );
  // The BOM makes Excel read Nepali text as UTF-8.
  const blob = new Blob(["﻿" + [header.join(","), ...lines].join("\r\n")], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `inquiries-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function SchoolInquiryInbox() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState("active");
  // `?type=ADMISSION` / `?source=WEBSITE` (device alerts, Settings) preselect a filter.
  const [source, setSource] = useState(() => asked(searchParams, "source", ["WEBSITE", "PRAAVYO"]));
  const [type, setType] = useState(() => asked(searchParams, "type", ["GENERAL", "ADMISSION"]));
  const [search, setSearch] = useState("");
  const [state, setState] = useState({
    loading: true,
    error: "",
    inquiries: [],
    counts: { NEW: 0, READ: 0, ARCHIVED: 0 },
    sources: { WEBSITE: 0, PRAAVYO: 0 },
    types: { GENERAL: 0, ADMISSION: 0 },
  });
  const [openId, setOpenId] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async (status, from, kind, { silent = false } = {}) => {
    if (!silent) setState((current) => ({ ...current, loading: true, error: "" }));
    try {
      const query = new URLSearchParams({ status });
      if (from) query.set("source", from);
      if (kind) query.set("type", kind);
      const res = await fetch(`/api/school/inquiries?${query}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || "Inquiries could not be loaded.");
      setState({
        loading: false,
        error: "",
        inquiries: json.data?.inquiries || [],
        counts: json.data?.counts || { NEW: 0, READ: 0, ARCHIVED: 0 },
        sources: json.data?.sources || { WEBSITE: 0, PRAAVYO: 0 },
        types: json.data?.types || { GENERAL: 0, ADMISSION: 0 },
      });
    } catch (error) {
      setState((current) => ({ ...current, loading: false, error: error.message }));
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => load(tab, source, type), 0);
    return () => clearTimeout(timer);
  }, [load, tab, source, type]);

  // A new inquiry appears in the open list straight away.
  useEffect(() => {
    const onInquiry = () => load(tab, source, type, { silent: true });
    window.addEventListener(INQUIRY_EVENT, onInquiry);
    return () => window.removeEventListener(INQUIRY_EVENT, onInquiry);
  }, [load, tab, source, type]);

  async function setStatus(inquiry, status) {
    setBusyId(inquiry.id);
    try {
      const res = await fetch(`/api/school/inquiries/${inquiry.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || "The inquiry could not be updated.");
      const updated = json.data.inquiry;
      setState((current) => {
        const counts = { ...current.counts };
        counts[inquiry.status] = Math.max(0, (counts[inquiry.status] || 0) - 1);
        counts[updated.status] = (counts[updated.status] || 0) + 1;
        // Leave the current list when the row no longer belongs on this tab.
        const belongs = tab === "active" ? updated.status !== "ARCHIVED" : updated.status === tab;
        const inquiries = belongs
          ? current.inquiries.map((row) => (row.id === updated.id ? updated : row))
          : current.inquiries.filter((row) => row.id !== updated.id);
        return { ...current, counts, inquiries };
      });
      // The sidebar's "new inquiries" badge follows straight away.
      if (inquiry.status === "NEW" || updated.status === "NEW") reloadWorkIndicators();
    } catch (error) {
      setState((current) => ({ ...current, error: error.message }));
    } finally {
      setBusyId("");
    }
  }

  function toggle(inquiry) {
    const opening = openId !== inquiry.id;
    setOpenId(opening ? inquiry.id : "");
    if (opening && inquiry.status === "NEW") setStatus(inquiry, "READ");
  }

  const query = search.trim().toLowerCase();
  const visible = useMemo(
    () =>
      state.inquiries.filter(
        (row) =>
          !query ||
          `${row.name} ${row.email} ${row.phone} ${row.subject} ${row.message} ${row.admission?.studentName || ""} ${row.admission?.grade || ""}`
            .toLowerCase()
            .includes(query)
      ),
    [state.inquiries, query]
  );
  const [shown, more] = useShowMore(visible);
  const publicUrl = session?.user?.id ? `/schools/${session.user.id}#inquiry` : "";
  const total = state.counts.NEW + state.counts.READ + state.counts.ARCHIVED;
  const shareForm = publicUrl && <PublicShareButton href={publicUrl} label="Copy form link" className="btn btn-secondary" />;

  return (
    <div className="space-y-4">
      {/* The tabs above already name the screen. */}
      <h1 className="sr-only">Inquiries</h1>
      {total > 0 && (
        <div className="page-actions flex flex-wrap items-center justify-end gap-2">
          {shareForm}
          <button type="button" onClick={() => downloadCsv(visible)} disabled={!visible.length} className="btn btn-secondary">
            <Download aria-hidden /> Export CSV
          </button>
        </div>
      )}
      <ListTabs
        label="Inquiries"
        tabs={inquiryTabs(state.counts)}
        active={tab === "active" ? "ALL" : tab}
        onChange={(key) => { setTab(key === "ALL" ? "active" : key); setOpenId(""); }}
      />
      {(state.inquiries.length > FEW || search || source || type) && (
        <ListSearch
          label="Search inquiries"
          search={search}
          onSearch={setSearch}
          onClear={() => { setSearch(""); setSource(""); setType(""); }}
          selects={inquiryFilters({
            sources: state.sources, types: state.types, source, type,
            onSource: (value) => { setSource(value); setOpenId(""); },
            onType: (value) => { setType(value); setOpenId(""); },
          })}
        />
      )}

      {state.error && (
        <AlertBanner
          type="error"
          title="Something went wrong"
          message={state.error}
          action={<button type="button" onClick={() => load(tab, source, type)} className="btn btn-ghost btn-sm">Try again</button>}
        />
      )}

      {state.loading ? (
        <div className="list divide-y divide-line" aria-label="Loading inquiries">
          {[1, 2, 3].map((index) => (
            <div key={index} className="flex gap-3 p-3.5 sm:gap-4 sm:p-4">
              <div className="skeleton h-[4.5rem] w-14 shrink-0" />
              <div className="flex-1 space-y-2 py-1">
                <div className="skeleton h-4 w-1/2" />
                <div className="skeleton h-3 w-full" />
              </div>
            </div>
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Inbox}
            title={query || source || type ? "No inquiries match" : tab === "NEW" ? "No new inquiries" : tab === "ARCHIVED" ? "Nothing archived" : "No inquiries yet"}
            description={total === 0 ? "Families ask here from your public page or your website." : ""}
            action={total === 0 ? shareForm : null}
          />
        </div>
      ) : (
        <div>
          <ul className="list m-0 list-none divide-y divide-line p-0">
            {shown.map((inquiry) => (
              <InquiryRow
                key={inquiry.id}
                inquiry={inquiry}
                open={openId === inquiry.id}
                busy={busyId === inquiry.id}
                onToggle={() => toggle(inquiry)}
                onStatus={(status) => setStatus(inquiry, status)}
              />
            ))}
          </ul>
          {more}
        </div>
      )}
    </div>
  );
}
