"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import TalentPicker from "@/components/talent/TalentPicker";
import { readJson } from "@/lib/client/readJson";

const NONE = { category: "", item: "" };

/** A student without a school: the talents organisers can find them by. Each choice saves at once. */
export default function MyTalents({ isPublic }) {
  const [talents, setTalents] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [choice, setChoice] = useState(NONE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    Promise.all(["/api/student/talent-discovery", "/api/talent-discovery/categories"].map((url) => fetch(url, { cache: "no-store" }).then(async (response) => {
      const payload = await readJson(response);
      if (!response.ok) throw new Error(payload.message);
      return payload.data;
    })))
      .then(([mine, all]) => {
        if (!live) return;
        setTalents(mine.categories || []);
        setCatalog(all.categories || []);
      })
      .catch(() => live && setError("Your talents could not be loaded. Refresh the page."));
    return () => { live = false; };
  }, []);

  const save = async (next) => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/student/talent-discovery", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ categories: next }) });
      const payload = await readJson(response);
      if (!response.ok) throw new Error(payload.message || "This could not be saved. Try again.");
      setTalents(payload.data.categories || []);
      setChoice(NONE);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  };

  const choose = (value) => {
    const known = talents.some((row) => row.category === value.category && row.item === value.item);
    if (value.item && !known) save([...talents, value]);
    else setChoice({ ...value, item: "" });
  };

  return (
    <div className="space-y-3 rounded-card border border-line p-4">
      <div>
        <h3 className="font-semibold text-ink">My talents</h3>
        <p className="text-sm text-muted">{isPublic ? "Organisers can find you by these." : "Organisers can find you by these when your profile is public."}</p>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {talents?.length > 0 && (
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
          {talents.map((row) => (
            <li key={`${row.category}:${row.item}`}>
              <button type="button" disabled={busy} onClick={() => save(talents.filter((other) => other !== row))} aria-label={`Remove ${row.item}`} className="btn btn-secondary btn-sm inline-flex items-center gap-1.5">{row.item} <X aria-hidden size={14} /></button>
            </li>
          ))}
        </ul>
      )}
      {talents && talents.length < 20 && (
        <fieldset disabled={busy} className="m-0 grid min-w-0 gap-3 border-0 p-0 sm:grid-cols-2">
          <TalentPicker categories={catalog} value={choice} onChange={choose} categoryLabel="Add a talent" />
        </fieldset>
      )}
    </div>
  );
}
