"use client";

import { useRef, useState } from "react";
import { RULE, TOLD_BY } from "@/lib/khoj/khoj";
import { NEPAL_DISTRICTS } from "@/lib/location/nepalLocations";
import { sendJson } from "@/lib/client/sendJson";

/** One word, its meaning, who told it, and where. The district stays for the next word. */
export default function WordForm({ district = "", onSaved }) {
  const [form, setForm] = useState({ word: "", meaning: "", toldBy: "", district: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const first = useRef(null);
  const set = (name) => (event) => setForm((now) => ({ ...now, [name]: event.target.value }));
  const place = form.district || district;

  const send = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await sendJson("POST", "/api/khoj", { ...form, district: place });
      setForm((now) => ({ ...now, word: "", meaning: "" }));
      first.current?.focus();
      onSaved(data);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={send} className="card space-y-3 p-4">
      <div>
        <label htmlFor="khoj-word" className="font-semibold text-ink">Old word</label>
        <input ref={first} id="khoj-word" value={form.word} onChange={set("word")} maxLength={40} required placeholder="ढिकी" autoComplete="off" className="input mt-1 w-full text-lg" />
      </div>
      <div>
        <label htmlFor="khoj-meaning" className="font-semibold text-ink">What does it mean?</label>
        <textarea id="khoj-meaning" value={form.meaning} onChange={set("meaning")} maxLength={300} required rows={2} placeholder="A wooden tool for pounding rice" className="input mt-1 w-full" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="khoj-told" className="font-semibold text-ink">Who told you?</label>
          <select id="khoj-told" value={form.toldBy} onChange={set("toldBy")} required className="input mt-1 w-full"><option value="">Choose</option>{TOLD_BY.map((name) => <option key={name}>{name}</option>)}</select>
        </div>
        <div>
          <label htmlFor="khoj-district" className="font-semibold text-ink">District</label>
          <select id="khoj-district" value={place} onChange={set("district")} required className="input mt-1 w-full"><option value="">Choose</option>{NEPAL_DISTRICTS.map(({ id, name }) => <option key={id}>{name}</option>)}</select>
        </div>
      </div>
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
      <button type="submit" disabled={busy} className="btn btn-primary w-full">{busy ? "Saving…" : "Save this word"}</button>
      <p className="text-sm text-muted">{RULE} Everyone can see your first name, grade and district.</p>
    </form>
  );
}
