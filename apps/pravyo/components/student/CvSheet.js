/* eslint-disable @next/next/no-img-element -- pictures come from runtime media addresses. */
import Link from "next/link";
import { Plus } from "lucide-react";
import AppDate from "@/components/common/AppDate";
import AppPeriod from "@/components/common/AppPeriod";
import { CV_EXAMPLES, cvParts } from "@/lib/students/cv";
import { PROFILE_PATH } from "@/lib/students/studentScreens";

/**
 * The CV as it is downloaded. Every direct child is one block that
 * downloadA4Pages can move to the next A4 page, so the blocks stay flat and
 * the first of a part carries its name. The two columns follow the width of
 * the paper, not of the screen: the PDF is the same from a phone. What is
 * marked `data-screen-only` (add buttons, examples) is taken out of the PDF.
 */
const ADD = { roles: "LEADERSHIP", projects: "PROJECT", awards: "AWARD", skills: "SKILL" };

/** Opens the form that also puts it on the profile, or the words beside the CV. */
function Add({ part, label }) {
  const look = "inline-flex min-h-10 items-center gap-1 text-[14px] font-semibold text-brand";
  const words = <><Plus aria-hidden size={15} /> Add<span className="sr-only"> to {label}</span></>;
  return ADD[part]
    ? <Link data-screen-only="" href={`${PROFILE_PATH}/portfolio?add=${ADD[part]}&from=cv`} className={look}>{words}</Link>
    : <a data-screen-only="" href="#cv-words" className={look}>{words}</a>;
}

function Block({ label, add, first = false, example = false, children }) {
  return (
    <div {...(example && { "data-screen-only": "" })} className={`grid gap-x-6 text-[15px] leading-normal @lg:grid-cols-[132px_minmax(0,1fr)] ${first ? "mt-5 border-t border-line pt-4" : "mt-3"}`}>
      <p className={`m-0 text-[14px] font-semibold text-brand-strong ${first ? "max-@lg:mb-1" : "max-@lg:hidden"}`}>{first && <span className="flex flex-wrap items-center gap-x-3 @lg:block"><span className="block">{label}</span>{add && <Add part={add} label={label} />}</span>}</p>
      <div className="min-w-0 [overflow-wrap:anywhere]">{children}</div>
    </div>
  );
}

const Example = ({ children }) => <div className="rounded-control border border-dashed border-line-strong px-3 py-2 opacity-70"><span className="badge badge-neutral float-right ml-2 text-xs">Example</span>{children}</div>;
const part = (label, rows, draw, add) => (rows.length || !add
  ? rows.map((row, index) => <Block key={row.key || index} label={label} add={add} first={index === 0}>{draw(row)}</Block>)
  : <Block key={label} label={label} add={add} first example><Example><Row {...CV_EXAMPLES[add]} /></Example></Block>);

const Row = ({ title, by, when, text }) => (
  <>
    <p className="m-0 flex flex-wrap items-baseline justify-between gap-x-4"><strong className="font-semibold text-ink">{title}</strong>{when && <span className="text-[13px] text-muted">{when}</span>}</p>
    {by && <p className="m-0 text-body">{by}</p>}
    {text && <p data-a4-text className="m-0 mt-1 whitespace-pre-line text-body">{text}</p>}
  </>
);
const period = (row, ongoing = false) => (row.start || row.end) && <AppPeriod start={row.start} end={row.end} endWords={ongoing ? "now" : ""} />;
const grades = ({ firstGrade, lastGrade }) => (firstGrade === lastGrade ? lastGrade : `${firstGrade} to ${lastGrade}`);

export default function CvSheet({ page, form, code }) {
  const parts = cvParts(page, form);
  const photo = page.photoUrl && !form.hidden.includes("photo") ? page.photoUrl : "";
  const where = [page.grade, page.school?.name].filter(Boolean).join(", ");
  const contact = [form.phone, form.email, form.address].map((word) => word.trim()).filter(Boolean);
  const words = [["Skills", parts.skills, form.hidden.includes("skills") ? "" : "skills"], ["Languages", form.languages, "languages"], ["Interests", form.interests, "interests"], [page.dreamLabel, page.dreams]].filter(([, list, add]) => list.length || add);
  // Left out on purpose: no example in its place.
  const addTo = (name) => (page[name].length && !parts[name].length ? "" : name);

  return (
    <section id="cv-sheet" aria-label="My CV" className="@container card bg-white p-5 text-ink sm:p-10">
      <div className="flex items-center gap-5 border-b-4 border-brand pb-5">
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <h2 className="m-0 text-[32px] font-bold leading-tight text-brand-strong">{page.name}</h2>
          {form.line.trim() && <p className="m-0 mt-1 text-[17px] text-ink">{form.line}</p>}
          {where && <p className="m-0 mt-0.5 text-[15px] text-muted">{where}</p>}
          {contact.length > 0 && <p className="m-0 mt-2 flex flex-wrap gap-x-5 text-[14px] text-ink">{contact.map((word) => <span key={word}>{word}</span>)}</p>}
        </div>
        {photo && <img src={photo} alt="" className="h-28 w-24 shrink-0 rounded-control object-cover" />}
      </div>

      {form.about.trim() && <div className="mt-5 text-[16px] leading-relaxed text-ink"><p data-a4-text className="m-0 whitespace-pre-line [overflow-wrap:anywhere]">{form.about}</p></div>}
      {part("Experience", parts.roles, (row) => <Row title={row.title} by={row.by} when={period(row, true)} text={row.text} />, addTo("roles"))}
      {part("Education", parts.education, (row) => <Row title={row.name} by={grades(row)} when={period({ start: row.start, end: row.current ? null : row.end }, row.current)} />)}
      {part("Projects", parts.projects, (row) => <Row title={row.title} by={row.by} when={period(row)} text={row.text} />, addTo("projects"))}
      {part("Awards and certificates", parts.awards, (row) => <Row title={row.title} by={row.by} when={row.date && <AppDate value={row.date} mode="monthYear" />} />, addTo("awards"))}
      {part("Activities", parts.activities, (row) => <Row title={row.title} by={row.by} when={period(row)} text={row.text} />)}
      {part("Published writing", parts.writings, (row) => <Row title={row.title} by={row.by} when={row.date && <AppDate value={row.date} mode="monthYear" />} />)}
      {words.map(([label, list, add]) => <Block key={label} label={label} add={add} first example={!list.length}>{list.length ? list.join(", ") : <Example>{CV_EXAMPLES[add]}</Example>}</Block>)}
      {part("Recommended by", parts.recommendations, (row) => <Row title={row.name} by={row.about} text={row.text} />)}
      {code && (
        <Block label="My profile" first>
          <div className="flex items-center gap-4"><img src={code} alt="Code that opens my profile" className="h-20 w-20" /><p className="m-0 text-[14px] text-muted">Point a phone camera here to see my profile and check my certificates.</p></div>
        </Block>
      )}
    </section>
  );
}
