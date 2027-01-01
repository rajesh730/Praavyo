"use client";
/* eslint-disable @next/next/no-img-element -- pictures come from runtime media addresses. */

import { memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import localFont from "next/font/local";
import useCalendarPreference from "@/lib/client/useCalendarPreference";
import { formatMonthYear } from "@/lib/shared/nepaliDate";
import { CV_EXAMPLES, cvParts } from "@/lib/students/cv";
import { bestAwards, colourOf, cutPages, designOf, journeyOf, NORMAL, PAGE, SIZES } from "@/lib/students/cvDesign";
import styles from "@/components/student/Cv.module.css";

const serif = localFont({ src: "../certificates/fonts/EBGaramond-latin.woff2", weight: "400 800", display: "swap", preload: false, variable: "--cv-serif" });

const Tick = () => <svg className={styles.tick} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label="Can be checked"><circle cx="12" cy="12" r="10" /><path d="m7.5 12.5 3 3 6-6.5" /></svg>;
const Tag = () => <span className={styles.tag}>Example</span>;

function Row({ row, inline, right }) {
  return (
    <>
      <p className={styles.line}>
        <span><b>{row.title}</b>{row.tick && <Tick />}{inline && row.by && <span className={styles.by}>, {row.by}</span>}{row.example && <Tag />}</span>
        {right || (row.when && <span className={styles.when}>{row.when}</span>)}
      </p>
      {!inline && row.by && <p className={styles.by}>{row.by}</p>}
      {row.text && <p className={styles.text}>{row.text}</p>}
    </>
  );
}

const Skills = ({ skills, example }) => <div className={styles.proof}>{example ? <p>{skills}<Tag /></p> : <ul>{skills.map(({ name, proof }) => <li key={name}><b>{name}</b>{proof && <small>{proof}</small>}</li>)}</ul>}</div>;
const Fact = ({ label, example, children }) => <div className={`${styles.fact} ${example ? styles.example : ""}`}><h2>{label}</h2>{children}</div>;
const Words = ({ label, words, example }) => (words.length || example ? <Fact label={label} example={!words.length}><p>{words.length ? words.join(", ") : <>{example}<Tag /></>}</p></Fact> : null);
/** `most`: how many stand with their proof; the others follow in one line. */
const SkillsFact = ({ cv, most = 9 }) => (cv.skills.length || cv.examples.skills ? (
  <Fact label="Skills" example={!cv.skills.length}>
    <Skills skills={cv.skills.length ? cv.skills.slice(0, most) : cv.examples.skills} example={!cv.skills.length} />
    {cv.skills.length > most && <p>Also: {cv.skills.slice(most).map(({ name }) => name).join(", ")}</p>}
  </Fact>
) : null);

const Photo = ({ cv }) => cv.photo && <img src={cv.photo} alt="" className={styles.photo} />;
const Contact = ({ cv }) => cv.contact.length > 0 && <p className={styles.contact}>{cv.contact.map((word) => <span key={word}>{word}</span>)}</p>;
const About = ({ cv }) => cv.about && <p className={styles.about}>{cv.about}</p>;
const Code = ({ cv }) => cv.code && (
  <a href={cv.address} className={styles.code}><img src={cv.code} alt="Code that opens my profile" /><span>Scan to see my Praavyo profile.{cv.hasTick && <><br />Results with <Tick /> can be checked there.</>}</span></a>
);
/** Name and contact. `where` is said only when the line below the name does not say it. */
function Name({ cv, contact = true }) {
  return <><h1>{cv.name}</h1>{cv.line && <p className={styles.lead}>{cv.line}</p>}{cv.where && <p className={cv.line ? styles.by : styles.lead} style={{ color: "inherit" }}>{cv.where}</p>}{contact && <Contact cv={cv} />}</>;
}

/** Everything the designs draw, in plain words. Examples stand only where nothing is. */
function useCv({ page, form, code, address, examples }) {
  const { calendar } = useCalendarPreference();
  return useMemo(() => {
    const parts = cvParts(page, form);
    const month = (value) => (value ? formatMonthYear(value, calendar) : "");
    const period = (row, ongoing) => {
      const [from, to] = [month(row.start), row.end ? month(row.end) : ongoing && row.start ? "now" : ""];
      return from && to && from !== to ? `${from} – ${to}` : from || to;
    };
    const rows = (list, more) => list.map((row) => ({ ...row, ...more(row) }));
    const lists = {
      education: rows(parts.education, (row) => ({ key: `school:${row.id}:${row.lastGrade}`, title: row.name, by: row.firstGrade === row.lastGrade ? row.lastGrade : `${row.firstGrade} to ${row.lastGrade}`, when: period({ start: row.start, end: row.current ? null : row.end }, row.current) })),
      awards: rows(parts.awards, (row) => ({ when: month(row.date), text: "", tick: Boolean(code && row.open) })),
      projects: rows(parts.projects, (row) => ({ when: period(row) })),
      roles: rows(parts.roles, (row) => ({ when: period(row, true) })),
      activities: rows(parts.activities, (row) => ({ when: period(row) })),
      writings: rows(parts.writings, (row) => ({ when: month(row.date), text: "" })),
    };
    const shown = {};
    if (examples) {
      // Left out on purpose: no example in its place.
      for (const name of ["roles", "projects", "awards"]) if (!page[name].length) lists[name] = [{ key: `example:${name}`, example: true, ...CV_EXAMPLES[name] }];
      if (!page.skills.length) shown.skills = CV_EXAMPLES.skills;
      for (const name of ["languages", "interests"]) if (!form[name].length) shown[name] = CV_EXAMPLES[name];
    }
    return {
      name: page.name,
      line: form.line.trim(),
      where: [page.grade, page.school?.name].filter(Boolean).join(", "),
      about: form.about.trim(),
      photo: page.photoUrl && !form.hidden.includes("photo") ? page.photoUrl : "",
      contact: [form.phone, form.email, form.address].map((word) => word.trim()).filter(Boolean),
      lists,
      month,
      skills: parts.skills,
      languages: form.languages,
      interests: form.interests,
      dreams: page.dreams,
      dreamLabel: page.dreamLabel,
      recommendations: parts.recommendations.map((row) => ({ key: row.key, title: row.name, by: row.about, text: `“${row.text}”`, at: row.date })),
      examples: shown,
      code,
      address,
      hasTick: lists.awards.some((row) => row.tick),
    };
  }, [page, form, code, address, examples, calendar]);
}

const LABELS = { education: "Education", awards: "Awards and certificates", projects: "Projects", roles: "Experience", activities: "Activities", writings: "Published writing", recommendations: "What my teacher says" };
const block = (key, first, children, example) => <div key={key} data-first={first ? "" : undefined} className={`${styles.block} ${example ? styles.example : ""}`}>{children}</div>;
const part = (cv, name, inline, rows = name === "recommendations" ? cv.recommendations : cv.lists[name]) => rows.map((row, index) => block(row.key, index === 0, <>{index === 0 && <h2>{LABELS[name]}</h2>}<Row row={row} inline={inline} /></>, row.example));
const wordsBlocks = (cv) => [["Languages", cv.languages, cv.examples.languages], ["Interests", cv.interests, cv.examples.interests], [cv.dreamLabel, cv.dreams]].filter(([, words, example]) => words.length || example);

function classic(cv) {
  const words = [["Skills", cv.skills.map(({ name }) => name), cv.examples.skills], ...wordsBlocks(cv)].filter(([, list, example]) => list.length || example);
  return {
    top: <div className={styles.top}><Name cv={cv} /></div>,
    blocks: [
      cv.about && <About key="about" cv={cv} />,
      ...part(cv, "education", true), ...part(cv, "awards", true), ...part(cv, "projects", true), ...part(cv, "roles", true), ...part(cv, "activities", true), ...part(cv, "writings", true),
      words.length > 0 && block("words", true, <><h2>Skills, languages and interests</h2>{words.map(([label, list, example]) => <p key={label} className={list.length ? "" : styles.example}><b style={{ fontWeight: 600 }}>{label}:</b> {list.length ? list.join(", ") : <>{example}<Tag /></>}</p>)}</>),
      ...part(cv, "recommendations", true),
    ],
    foot: cv.code && <div className={styles.foot} data-foot=""><Code cv={cv} /></div>,
  };
}

function sidebar(cv) {
  return {
    side: (
      <>
        <Photo cv={cv} />
        {cv.contact.length > 0 && <Fact label="Contact">{cv.contact.map((word) => <p key={word}>{word}</p>)}</Fact>}
        <SkillsFact cv={cv} />
        <Words label="Languages" words={cv.languages} example={cv.examples.languages} />
        <Words label="Interests" words={cv.interests} example={cv.examples.interests} />
        <Words label={cv.dreamLabel} words={cv.dreams} />
        {cv.code && <div className={styles.foot}><Code cv={cv} /></div>}
      </>
    ),
    top: <Name cv={cv} contact={false} />,
    blocks: [cv.about && <About key="about" cv={cv} />, ...["education", "awards", "projects", "roles", "activities", "writings", "recommendations"].flatMap((name) => part(cv, name, true))],
  };
}

function header(cv) {
  return {
    top: <div className={styles.top}><Photo cv={cv} /><div style={{ minWidth: 0 }}><Name cv={cv} /></div></div>,
    blocks: [
      cv.about && <About key="about" cv={cv} />,
      ...["roles", "projects", "education", "awards", "activities", "writings"].flatMap((name) => part(cv, name, true)),
      (cv.skills.length > 0 || cv.examples.skills) && block("skills", true, <><h2>Skills</h2><Skills skills={cv.skills.length ? cv.skills : cv.examples.skills} example={!cv.skills.length} /></>, !cv.skills.length),
      wordsBlocks(cv).length > 0 && block("words", true, <div className={styles.pair}>{wordsBlocks(cv).map(([label, words, example]) => <Words key={label} label={label} words={words} example={example} />)}</div>),
      ...part(cv, "recommendations", true),
    ],
    foot: cv.code && <div className={styles.foot} data-foot=""><Code cv={cv} /></div>,
  };
}

function journey(cv) {
  const rows = journeyOf({ ...cv.lists, recommendations: cv.recommendations });
  const yearOf = (row) => (row.at ? cv.month(row.at).split(" ").at(-1) : row.example ? "" : row.current ? "Now" : "More");
  const facts = cv.skills.length || cv.languages.length || cv.interests.length || Object.keys(cv.examples).length || cv.code;
  return {
    top: <div className={styles.top}><div style={{ minWidth: 0 }}><Name cv={cv} /><About cv={cv} /></div><Photo cv={cv} /></div>,
    blocks: rows.map((row, index) => (
      <div key={row.key} className={`${styles.step} ${row.example ? styles.example : ""}`}>
        <span className={styles.year}>{(index === 0 || yearOf(rows[index - 1]) !== yearOf(row)) && yearOf(row)}</span>
        <div className={styles.stop} data-prize={row.label === "Prize" ? "" : undefined}><Row row={row} right={<span className={styles.kind}>{row.label}</span>} /></div>
      </div>
    )),
    foot: facts && <div className={styles.foot} data-foot=""><div><SkillsFact cv={cv} most={4} /></div><div><Words label="Languages" words={cv.languages} example={cv.examples.languages} /><Words label="Interests" words={cv.interests} example={cv.examples.interests} /></div><Code cv={cv} /></div>,
  };
}

function showcase(cv) {
  const first = cv.lists.awards[0];
  const best = first?.example ? [{ key: "example", place: "2nd place", title: "Spelling contest", by: first.by, example: true }] : bestAwards(cv.lists.awards);
  const inBox = new Set(best.map((row) => row.key));
  const others = cv.lists.awards.filter((row) => !row.example && !inBox.has(row.key));
  return {
    top: (
      <>
        <div className={styles.top} data-best={best.length ? "" : undefined}><div style={{ minWidth: 0 }}><Name cv={cv} /></div><Photo cv={cv} /></div>
        {best.length > 0 && <div className={styles.best}>{best.map((row) => <div key={row.key}><b>{row.place}</b><span>{row.title}{row.example && <Tag />}</span><small>{row.by}</small></div>)}</div>}
      </>
    ),
    blocks: [cv.about && <About key="about" cv={cv} />, ...["projects", "roles"].flatMap((name) => part(cv, name)), ...part(cv, "awards", false, others), ...["activities", "writings", "recommendations"].flatMap((name) => part(cv, name))],
    side: <>{part(cv, "education")}<SkillsFact cv={cv} /><Words label="Languages" words={cv.languages} example={cv.examples.languages} /><Words label="Interests" words={cv.interests} example={cv.examples.interests} /><Words label={cv.dreamLabel} words={cv.dreams} /></>,
    foot: cv.code && <div className={styles.foot} data-foot=""><Code cv={cv} /></div>,
  };
}
const DRAW = { classic, sidebar, header, journey, showcase };

/** One sheet of A4. `from` and `to` are the blocks that stand on it. */
function Sheet({ cv, design, drawn, colour, size, dense, from = 0, to, number = 1, count = 1, measure, sheetRef }) {
  const { size: k, gap, row } = SIZES[size];
  const first = number === 1;
  const blocks = <div data-flow="" className={`${styles.flow} ${design === "sidebar" || design === "showcase" ? "" : first ? "" : styles.later}`}>{drawn.blocks.slice(from, to)}</div>;
  const running = !first && <p className={styles.running} data-running=""><span>{design === "sidebar" ? "" : cv.name}</span><span>Page {number}</span></p>;
  return (
    <article ref={sheetRef} data-page={measure ? undefined : ""} data-measure={measure ? "" : undefined} data-dense={dense ? "" : undefined} data-colour={colour} aria-label={count > 1 ? `Page ${number} of ${count}` : undefined} className={`${styles.page} ${styles[design]} ${serif.variable}`} style={{ "--k": k, "--gap": `${gap}px`, "--row": `${row}px` }}>
      {running}
      {design === "sidebar" ? (
        <>
          <div className={styles.side} data-side="">{first ? drawn.side : <p style={{ fontWeight: 600, fontSize: 18 }}>{cv.name}</p>}</div>
          <div className={`${styles.main} ${first ? "" : styles.later}`}>{first && drawn.top}{blocks}</div>
        </>
      ) : design === "showcase" ? (
        <>{first && drawn.top}<div className={`${styles.cols} ${first ? "" : styles.later}`}>{blocks}{first && <div className={styles.side} data-side="">{drawn.side}</div>}</div>{first && drawn.foot}</>
      ) : <>{first && drawn.top}{blocks}{first && drawn.foot}</>}
    </article>
  );
}

/** The roomiest size that fits one page, or the normal size on more pages. */
function measureSheet(sheet) {
  const box = (node) => node.getBoundingClientRect();
  const rows = [...sheet.querySelector("[data-flow]").children];
  const side = sheet.querySelector("[data-side]");
  const foot = sheet.querySelector("[data-foot]");
  const read = ({ size, gap, row }, dense) => {
    sheet.style.setProperty("--k", size);
    sheet.style.setProperty("--gap", `${gap}px`);
    sheet.style.setProperty("--row", `${row}px`);
    sheet.toggleAttribute("data-dense", dense);
    const top = box(sheet).top;
    const limit = PAGE.height - PAGE.bottom - (foot ? box(foot).height + 8 : 0);
    const blocks = rows.map((node) => ({ top: box(node).top - top, bottom: box(node).bottom - top }));
    const sideEnds = side ? box(side).bottom - top : 0;
    return { blocks, limit, sideFits: sideEnds <= (foot ? limit : PAGE.height), fits: (blocks.at(-1)?.bottom ?? 0) <= limit };
  };
  for (const dense of [false, true]) {
    for (const [size, values] of SIZES.entries()) {
      const found = read(values, dense);
      if (found.fits && found.sideFits) return { size, dense, cuts: [rows.length] };
    }
  }
  const dense = !read(SIZES[NORMAL], false).sideFits;
  const { blocks, limit } = read(SIZES[NORMAL], dense);
  return { size: NORMAL, dense, cuts: cutPages(blocks, limit - blocks[0].top, PAGE.height - PAGE.top - PAGE.bottom) };
}

/**
 * The CV as real A4 pages. An unseen copy is measured first, so what stands on
 * the screen and what is downloaded break at the same place. `single` is the
 * small picture in the list of designs: only the first page, not measured.
 */
function CvSheet({ page, form, code = "", address = "", examples = false, single = false, draw }) {
  const cv = useCv({ page, form, code, address, examples });
  const design = designOf(form.design).id;
  const colour = colourOf(form);
  const drawn = useMemo(() => { const made = DRAW[design](cv); return { ...made, blocks: made.blocks.flat().filter(Boolean) }; }, [cv, design]);
  const ref = useRef(null);
  const [fit, setFit] = useState({ size: NORMAL, dense: false, cuts: [] });

  useLayoutEffect(() => {
    if (single) return undefined;
    let live = true;
    const run = () => {
      if (!live || !ref.current) return;
      const next = measureSheet(ref.current);
      setFit((now) => (JSON.stringify(now) === JSON.stringify(next) ? now : next));
    };
    run();
    // Words are wider or narrower once the real letters have arrived.
    document.fonts?.ready.then(run);
    document.fonts?.addEventListener?.("loadingdone", run);
    return () => { live = false; document.fonts?.removeEventListener?.("loadingdone", run); };
  }, [drawn, single]);

  const shared = { cv, design, drawn, colour };
  if (single) return <Sheet {...shared} size={NORMAL} />;
  const cuts = fit.cuts.length ? fit.cuts : [drawn.blocks.length];
  return (
    <>
      <div aria-hidden inert style={{ position: "fixed", left: -12000, top: 0, visibility: "hidden" }}><Sheet key={design} {...shared} size={NORMAL} measure sheetRef={ref} /></div>
      {draw(cuts.map((to, index) => <Sheet key={`${design}-${index}`} {...shared} size={fit.size} dense={fit.dense} from={index ? cuts[index - 1] : 0} to={index === cuts.length - 1 ? undefined : to} number={index + 1} count={cuts.length} />))}
    </>
  );
}

export default memo(CvSheet);
