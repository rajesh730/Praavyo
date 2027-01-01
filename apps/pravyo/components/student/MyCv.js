"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Download, Pencil, Plus, ZoomIn, ZoomOut } from "lucide-react";
import { downloadSheets } from "@pravyo/cas/lib/client/pdfDownload";
import AlertBanner from "@/components/ui/AlertBanner";
import Input from "@/components/ui/Input";
import LoadingState from "@/components/ui/LoadingState";
import CvSheet from "@/components/student/CvSheet";
import { sendJson } from "@/lib/client/sendJson";
import useAnswer from "@/lib/client/useAnswer";
import { cardQrSvg } from "@/lib/shared/cardQr";
import { CV_LANGUAGES, cvForm, cvToSave } from "@/lib/students/cv";
import { colourOf, CV_COLOURS, CV_DESIGNS, PAGE } from "@/lib/students/cvDesign";
import { PROFILE_PATH } from "@/lib/students/studentScreens";

const listOf = (text) => text.split(",").map((word) => word.trim()).filter(Boolean);

const PARTS = [["Experience", "LEADERSHIP"], ["Project", "PROJECT"], ["Award", "AWARD"], ["Skill", "SKILL"]];
const THUMB = 92;
// Empty parts show an example here. The PDF is drawn from a copy without them.
const PRINT = "cv-print";

/** The pages as wide as the screen, or large enough to read on a phone. */
function Pages({ pages }) {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  const [large, setLarge] = useState(false);
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  const small = Math.min(1, (width || PAGE.width) / PAGE.width);
  const scale = large ? Math.max(small, 0.9) : small;
  return (
    <div className="min-w-0">
      {small < 0.7 && <button type="button" aria-pressed={large} onClick={() => setLarge(!large)} className="btn btn-secondary btn-sm mb-2 inline-flex items-center gap-2">{large ? <ZoomOut aria-hidden size={17} /> : <ZoomIn aria-hidden size={17} />} {large ? "Whole page" : "Make bigger"}</button>}
      <div ref={ref} className="space-y-4 overflow-x-auto" style={{ visibility: width ? "visible" : "hidden" }}>
        {pages.map((sheet, index) => (
          <div key={index} className="overflow-hidden border border-line bg-white" style={{ width: PAGE.width * scale, height: PAGE.height * scale }}>
            <div style={{ width: PAGE.width, transform: `scale(${scale})`, transformOrigin: "0 0" }}>{sheet}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
const drawPages = (pages) => <Pages pages={pages} />;
const drawPrint = (pages) => pages;

function Designs({ page, form, onChange }) {
  const colour = colourOf(form);
  return (
    <section aria-label="Design" className="card space-y-3 p-3 sm:p-4">
      <div className="flex gap-3 overflow-x-auto p-1">
        {CV_DESIGNS.map(({ id, name, hint }) => {
          const on = form.design === id;
          return (
            <button key={id} type="button" aria-pressed={on} onClick={() => onChange("design", id)} aria-label={`${name}: ${hint}`} className="flex w-[92px] shrink-0 flex-col items-start justify-start text-left sm:w-[116px]">
              <span aria-hidden inert className={`block overflow-hidden rounded-control bg-white outline ${on ? "outline-[3px] outline-brand" : "outline-1 outline-line-strong"}`} style={{ width: THUMB, height: (THUMB * PAGE.height) / PAGE.width }}>
                <span className="block" style={{ width: PAGE.width, transform: `scale(${THUMB / PAGE.width})`, transformOrigin: "0 0" }}><Thumb page={page} form={form} design={id} /></span>
              </span>
              <span className={`mt-2 block text-sm font-semibold ${on ? "text-brand-strong" : "text-ink"}`}>{name}</span>
              <span className="block text-xs text-muted">{hint}</span>
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold text-ink">Colour</span>
        {CV_COLOURS.map(([id, name, value]) => <button key={id} type="button" aria-label={name} title={name} aria-pressed={colour === id} onClick={() => onChange("colour", id)} className="flex h-10 w-10 items-center justify-center rounded-full"><span aria-hidden className={`block h-7 w-7 rounded-full outline-offset-2 ${colour === id ? "outline outline-[3px] outline-brand" : ""}`} style={{ background: value }} /></button>)}
      </div>
    </section>
  );
}
function Thumb({ page, form, design }) {
  const look = useMemo(() => ({ ...form, design }), [form, design]);
  return <CvSheet page={page} form={look} examples single />;
}

/** Everything on the CV that can be left out, by its part. */
function choicesOf(page) {
  const group = (label, rows, name = (row) => row.title) => [label, rows.map((row) => [row.key, name(row)])];
  return [
    group("Experience", page.roles),
    group("Projects", page.projects),
    group("Awards and certificates", page.awards),
    group("Activities", page.activities),
    group("Published writing", page.writings),
    group("Recommended by", page.recommendations.map((row) => ({ ...row, key: `recommendation:${row.id}` })), (row) => row.name),
    ["Other", [...(page.photoUrl ? [["photo", "My picture"]] : []), ...(page.skills.length ? [["skills", "Skills"]] : [])]],
  ].filter(([, rows]) => rows.length);
}

function Cv({ page, cv, publicPath }) {
  const [form, setForm] = useState(() => cvForm(page, cv));
  const [saved, setSaved] = useState(form);
  const [interests, setInterests] = useState(form.interests.join(", "));
  const [ownLanguage, setOwnLanguage] = useState("");
  const [code, setCode] = useState("");
  const later = useDeferredValue(form);
  const address = publicPath ? new URL(publicPath, typeof window === "undefined" ? "https://www.praavyo.com" : window.location.origin).toString() : "";
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const hasExample = [page.roles, page.projects, page.awards, page.skills, form.languages, form.interests].some((list) => !list.length);
  const changed = JSON.stringify(form) !== JSON.stringify(saved);

  useEffect(() => {
    if (!address) return undefined;
    let live = true;
    cardQrSvg(address).then((svg) => live && setCode(`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`), () => {});
    return () => { live = false; };
  }, [address]);

  const change = (field, value) => setForm((now) => ({ ...now, [field]: value }));
  const toggle = (field, word) => setForm((now) => ({ ...now, [field]: now[field].includes(word) ? now[field].filter((row) => row !== word) : [...now[field], word] }));
  const addLanguage = () => {
    const word = ownLanguage.trim();
    if (word && !form.languages.includes(word)) change("languages", [...form.languages, word]);
    setOwnLanguage("");
  };

  const save = async () => {
    await sendJson("PATCH", "/api/student/cv", cvToSave(page, form));
    setSaved(form);
  };
  /** One thing at a time, and a failure is said in words. */
  const run = (name, work) => async (event) => {
    event?.preventDefault();
    setBusy(name);
    setError("");
    try {
      await work();
    } catch (reason) {
      setError(reason.message);
    }
    setBusy("");
  };
  const download = run("download", async () => {
    if (changed) await save();
    await downloadSheets(document.querySelectorAll(`#${PRINT} [data-page]`), `${page.name} CV.pdf`, { readable: true, pixelRatio: 2.5 });
  });

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="min-w-0 space-y-4">
        <div className="flex gap-2">
          <button type="button" onClick={download} disabled={Boolean(busy)} className="btn btn-primary inline-flex flex-1 items-center justify-center gap-2 sm:flex-none"><Download aria-hidden size={18} /> {busy === "download" ? "Preparing PDF…" : "Download PDF"}</button>
          <a href="#cv-edit" className="btn btn-secondary inline-flex items-center gap-2 lg:hidden"><Pencil aria-hidden size={17} /> Edit</a>
        </div>
        {error && <AlertBanner type="error" message={error} />}
        {hasExample && <p className="text-sm text-muted">Parts marked Example show what you can write. They are never in your PDF.</p>}
        <Designs page={page} form={later} onChange={change} />
        <section id="cv-sheet" aria-label="My CV"><CvSheet page={page} form={form} code={code} address={address} examples draw={drawPages} /></section>
        <div id={PRINT} aria-hidden inert style={{ position: "fixed", left: -12000, top: 0 }}><CvSheet page={page} form={form} code={code} address={address} draw={drawPrint} /></div>
      </div>

      <div id="cv-edit" className="min-w-0 scroll-mt-20">
        <form onSubmit={run("save", save)} className="card space-y-4 p-4">
          <fieldset className="min-w-0">
            <legend className="font-semibold text-ink">Add to my CV</legend>
            <div className="mt-2 flex flex-wrap gap-2">{PARTS.map(([label, kind]) => <Link key={kind} href={`${PROFILE_PATH}/portfolio?add=${kind}&from=cv`} className="btn btn-secondary btn-sm inline-flex items-center gap-1"><Plus aria-hidden size={16} /> {label}</Link>)}</div>
          </fieldset>
          <h2 className="border-t border-line pt-4 text-lg">Change the words</h2>
          <Input label="Under my name" name="cv-line" value={form.line} maxLength={160} placeholder="Young artist and plant lover" onChange={(event) => change("line", event.target.value)} />
          <div>
            <label className="label" htmlFor="cv-about">About me</label>
            <textarea id="cv-about" className="input w-full" rows={5} maxLength={600} value={form.about} onChange={(event) => change("about", event.target.value)} />
          </div>
          <fieldset id="cv-words" className="min-w-0 scroll-mt-20">
            <legend className="label">Languages I speak</legend>
            <div className="flex flex-wrap gap-2">
              {[...new Set([...CV_LANGUAGES, ...form.languages])].map((word) => {
                const on = form.languages.includes(word);
                return <button key={word} type="button" aria-pressed={on} onClick={() => toggle("languages", word)} className={`min-h-10 rounded-full border px-3 text-sm font-semibold transition-colors ${on ? "border-brand bg-brand text-white" : "border-line-strong bg-surface text-ink hover:bg-surface-2"}`}>{word}</button>;
              })}
            </div>
            <div className="mt-2 flex items-end gap-2">
              <Input label="Another language" name="cv-language" wrapperClassName="min-w-0 flex-1" value={ownLanguage} maxLength={40} onChange={(event) => setOwnLanguage(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addLanguage(); } }} />
              <button type="button" className="btn btn-secondary" disabled={!ownLanguage.trim()} onClick={addLanguage}>Add</button>
            </div>
          </fieldset>
          <Input label="Interests" name="cv-interests" value={interests} maxLength={300} placeholder="Chess, drawing, football" onChange={(event) => { setInterests(event.target.value); change("interests", listOf(event.target.value).slice(0, 10)); }} />
          <fieldset className="min-w-0 space-y-3">
            <legend className="font-semibold text-ink">How to reach me</legend>
            <p className="text-sm text-muted">Only on this CV, never on your profile. Ask a parent before you give it to someone you do not know.</p>
            <Input label="Phone" name="cv-phone" type="tel" value={form.phone} maxLength={20} onChange={(event) => change("phone", event.target.value)} />
            <Input label="Email" name="cv-email" type="email" value={form.email} maxLength={120} onChange={(event) => change("email", event.target.value)} />
            <Input label="Town or village" name="cv-address" value={form.address} maxLength={120} onChange={(event) => change("address", event.target.value)} />
          </fieldset>
          {choicesOf(page).length > 0 && (
            <details className="border-t border-line pt-3">
              <summary className="min-h-10 cursor-pointer font-semibold text-brand-strong">Choose what to show</summary>
              {choicesOf(page).map(([label, rows]) => (
                <fieldset key={label} className="mt-2 min-w-0">
                  <legend className="text-sm text-muted">{label}</legend>
                  {rows.map(([key, name]) => (
                    <label key={key} className="flex min-h-10 cursor-pointer items-center gap-3 py-1">
                      <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--color-brand)]" checked={!form.hidden.includes(key)} onChange={() => toggle("hidden", key)} />
                      <span className="min-w-0 text-ink [overflow-wrap:anywhere]">{name}</span>
                    </label>
                  ))}
                </fieldset>
              ))}
            </details>
          )}
          <button type="submit" className="btn btn-primary w-full" disabled={Boolean(busy) || !changed}>{busy === "save" ? "Saving…" : changed ? "Save my CV" : "Saved"}</button>
        </form>
      </div>
    </div>
  );
}

/** My CV: made from the profile the moment it is opened, and changed beside it. */
export default function MyCv() {
  const { answer, error } = useAnswer("/api/student/cv");
  if (error) return <AlertBanner type="error" message={error} />;
  return answer ? <Cv {...answer.data} /> : <LoadingState title="Making your CV" />;
}
