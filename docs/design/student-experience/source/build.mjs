// node docs/design/student-experience/source/build.mjs          -> pages and START-HERE.html
// node docs/design/student-experience/source/build.mjs pictures -> also the pictures (needs Microsoft Edge)
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync } from "node:fs";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import path from "node:path";
import { PAGES, frame, outside, guide, i } from "./kit.mjs";
import "./screens/career.mjs"; import "./screens/profile.mjs"; import "./screens/public.mjs"; import "./screens/school.mjs"; import "./screens/life.mjs"; import "./screens/guides.mjs"; import "./screens/review.mjs"; import "./screens/social.mjs";
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, ".."), root = path.join(out, "../../..");
const P = (...a) => path.join(out, ...a);
for (const f of readdirSync(P("pages"))) if (f.endsWith(".html")) rmSync(P("pages", f));
// Like and the ready sentences really respond.
const TAP = `<script>addEventListener("click",(e)=>{const l=e.target.closest("[data-like]"),s=e.target.closest("[data-say]");if(l){const on=l.getAttribute("aria-pressed")!=="true",w=l.closest("article").querySelector("[data-who]"),t=w.dataset.who;l.setAttribute("aria-pressed",on);l.style.cssText=on?"color:#0d4093;background:#e8eff9":"";l.querySelector("span").textContent=on?"Liked":"Like";w.textContent=!on?t:t.startsWith("Be the")?"You like this":"You, "+t.replace("like","like")}if(s&&!s.disabled){const m=document.getElementById("mine").content.cloneNode(true);m.querySelector("p+p").textContent=s.dataset.say;document.getElementById("said").append(m);s.disabled=true;s.style.opacity=".4"}})</script>`;
const wrap = (title, body, css) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><link rel="stylesheet" href="${css}"></head><body>${body}</body></html>`;
const draw = { app: frame, outside, guide };
for (const p of PAGES) writeFileSync(P("pages", `${p.id}.html`), wrap(`${p.t} (design)`, draw[p.kind](p) + TAP, "assets/style.css"));
const ids = new Set(PAGES.map((p) => p.id)), broken = new Set();
for (const p of PAGES) for (const [, h] of draw[p.kind](p).matchAll(/href="([\w-]+)\.html"/g)) if (!ids.has(h)) broken.add(`${p.id} -> ${h}`);
if (broken.size) console.log("BROKEN LINKS", [...broken]);

const groups = [...new Set(PAGES.map((p) => p.g))].sort();
const tone = { New: "brand", Changed: "warning", "As today": "neutral" };
const slug = (g) => g.replace(/\W+/g, "-").toLowerCase();
const ordered = groups.flatMap((g) => PAGES.filter((p) => p.g === g));
const num = new Map(ordered.map((p, n) => [p.id, String(n + 1).padStart(2, "0")]));
const shot = (p, size) => `pictures/${size}/${num.get(p.id)}-${p.id}.png`;
writeFileSync(P("START-HERE.html"), wrap("Praavyo student design", `<div class="lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]"><nav class="border-line bg-surface p-5 lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto lg:border-r"><img src="pages/assets/logo.png" alt="Praavyo" class="mb-4 h-10 w-auto">${groups.map((g) => `<a class="nav-item" href="#${slug(g)}">${g}</a>`).join("")}</nav><main class="space-y-10 p-5 lg:p-8"><header class="max-w-3xl"><h1 class="text-3xl">The student side of Praavyo</h1><p class="mt-2">A design to look at, not built yet. Sita and everyone else in it are invented. Click any picture to open the screen; its buttons work.</p><div class="mt-4 flex flex-wrap gap-2"><a class="btn btn-primary" href="DEMO.html">${i("play")} See the demo</a><a class="btn btn-primary" href="DEMO-LIKE-COMMENT-SHARE.html">${i("thumbs-up")} Like, comment, share</a><a class="btn btn-primary" href="DEMO-SCHOOL-REVIEW.html">${i("message-square-text")} The school reads</a><a class="btn btn-primary" href="DEMO-KHOJ-RESEARCH.html">${i("search")} Khoj research</a><a class="btn btn-primary" href="DEMO-MY-SCHOOL.html">${i("school")} My School</a><a class="btn btn-secondary" href="pages/my-profile.html">My Profile</a><a class="btn btn-secondary" href="pages/public-profile.html">What a visitor sees</a></div><p class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm"><span><span class="badge badge-brand">New</span> does not exist today</span><span><span class="badge badge-warning">Changed</span> exists, the design changes it</span><span><span class="badge badge-neutral">As today</span> works like this already, drawn in the new layout</span></p></header>${groups.map((g) => `<section id="${slug(g)}" class="space-y-6"><h2 class="border-b border-line-strong pb-2 text-2xl">${g}</h2><div class="grid items-start gap-8 ${g.startsWith("8") ? "" : "sm:grid-cols-2 xl:grid-cols-3"}">${PAGES.filter((p) => p.g === g).map((p) => `<article><h3 class="text-lg">${num.get(p.id)}. ${p.t}</h3><p class="my-1.5"><span class="badge badge-${tone[p.state]}">${p.state}</span></p>${p.notes.length ? `<ul class="mb-3 list-disc space-y-1 pl-5 text-sm">${p.notes.map((n) => `<li>${n}</li>`).join("")}</ul>` : ""}<a href="pages/${p.id}.html" class="block overflow-hidden rounded-card border border-line-strong bg-surface"><img loading="lazy" class="block w-full" src="${shot(p, p.kind === "guide" ? "computer" : "phone")}" alt="${p.t}"></a>${p.kind === "guide" || p.phoneOnly ? "" : `<p class="mt-2 text-sm"><a class="font-semibold text-brand-strong" href="${shot(p, "computer")}">See it on a laptop</a></p>`}</article>`).join("")}</div></section>`).join("")}</main></div>`, "pages/assets/style.css"));

// The demo: the real size of a laptop, or a phone, and a short walk through the idea.
const STEPS = [["wall", "Sita signs in", "Her card on the left, the Wall in the middle, what fits her on the right."], ["my-profile", "My Profile", "Her career page. Scroll down: best work, roles, skills, recommendations."], ["my-direction", "My direction", "What she wants to become. Praavyo then shows events that fit."], ["event-result", "She wins a school event", "The certificate goes to her profile by itself."], ["add-role", "She adds a role", "Helping in a club is experience too."], ["ask-recommendation", "She asks her teacher", "Only her own teachers and organisers can recommend her."], ["my-cv", "Her CV", "Made from the profile, always ready."], ["public-profile", "A visitor opens her page", "Everything on one page, no tabs."], ["my-school", "My School", "The school's side: notices, results, events."], ["graduate-profile", "Seven years later", "The same page. Now it is a real career."]];
const SOCIAL = [["first-profile", "First sign-in", "The profile is open on Praavyo from the first day."], ["who-can-see", "Who can see it", "One choice with three answers."], ["wall", "Like on the Wall", "Tap Like under a post. It works."], ["comments", "Comment", "Tap a ready sentence. It appears at once."], ["comment-own", "Own words", "The writer reads them first."], ["comment-approve", "The writer decides", "Show it, or do not show it."], ["share-post", "Share", "On the Wall, or by WhatsApp and Viber."], ["report-comment", "Something unkind", "One tap hides it, then the school checks."], ["writer-view", "Numbers", "Only the writer sees how many likes."]];
const demo = (file, steps) => writeFileSync(P(file), wrap("Praavyo student demo", `<div class="flex h-dvh flex-col"><header class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line-strong bg-surface px-4 py-2"><div class="min-w-0 flex-1 basis-72"><strong class="text-ink" id="name"></strong><p class="text-sm" id="says"></p></div><div class="tabs !inline-flex" role="group" aria-label="Screen size"><button type="button" class="tab" data-size="laptop">${i("laptop", "", 17)} Laptop</button><button type="button" class="tab" data-size="phone">${i("smartphone", "", 17)} Phone</button></div><button type="button" class="btn btn-secondary" id="back">Back</button><button type="button" class="btn btn-primary" id="next">Next</button><a class="text-sm font-semibold text-brand-strong" href="START-HERE.html">All screens</a></header><div class="flex min-h-0 flex-1 justify-center" id="stage"><iframe id="screen" title="Praavyo" class="block h-full border-0 bg-canvas"></iframe></div></div><script>const S=${JSON.stringify(steps)},$=(x)=>document.getElementById(x);let at=Math.max(0,parseInt(location.hash.slice(1))-1||0);function go(n){at=(n+S.length)%S.length;$("name").textContent=(at+1)+" of "+S.length+". "+S[at][1];$("says").textContent=S[at][2];$("screen").src="pages/"+S[at][0]+".html"}function size(s){const f=$("screen"),p=s==="phone";f.style.cssText=p?"width:390px;max-height:820px;margin:auto;border:10px solid #101c30;border-radius:2rem;box-sizing:content-box;max-height:calc(100% - 40px)":"width:100%";document.querySelectorAll("[data-size]").forEach((b)=>{b.classList.toggle("is-active",b.dataset.size===s);b.onclick=()=>size(b.dataset.size)})}$("next").onclick=()=>go(at+1);$("back").onclick=()=>go(at-1);size(location.hash.includes("phone")?"phone":"laptop");go(at)</script>`, "pages/assets/style.css"));
demo("DEMO.html", STEPS);
demo("DEMO-LIKE-COMMENT-SHARE.html", SOCIAL);
demo("DEMO-KHOJ-RESEARCH.html", [["guide-khoj", "The idea", "Four steps, with the real screens."], ["research", "Choose a topic", "Each card shows who gives it."], ["research-topic", "A topic in depth", "The situation, the causes, links to read, and what students found."], ["research-school", "A topic from my school", "With the teacher's name and the last day."], ["research-org", "A topic from an organisation", "Praavyo has checked it."], ["research-add", "Add my research", "The topic stands on top. She writes below it."], ["research-picture", "Her own picture", "From her phone, or one of the topic's pictures."], ["research-share", "Private or public", "Her own choice."], ["research-own", "Start my own", "Her question becomes a topic for others."], ["research-student", "Others add to it", "Each part keeps its writer's name."], ["my-writing", "My Writing", "All my work, in three clear groups."], ["guide-school-topic", "How a school gives a topic", "And what the teacher sees after."], ["guide-givers", "Who can give a topic", "School, Praavyo, organisation, student."]]);
demo("DEMO-SCHOOL-REVIEW.html", [["guide-review", "The idea", "One piece goes back and forth."], ["research-share", "Sita chooses", "Only me, my school, or everyone."], ["review-sent", "Sent", "She sees who has it now."], ["school-read-list", "The school", "What the teacher must read."], ["school-send-back", "The school comments", "And sends the same piece back."], ["review-back", "Sita gets it back", "The comment stands first."], ["review-change", "She changes it", "The same piece, not a new one."], ["school-read", "The school reads again", "What is new is marked."], ["school-edit", "The school can edit", "Small corrections."], ["school-publish", "The school publishes", "In the school, or for everyone."], ["review-done", "Published", "Sita can ask for every school."], ["review-words", "What my teacher changed", "Nothing is changed in secret."], ["my-writing", "My Writing", "My turn stands on top."]]);
demo("DEMO-MY-SCHOOL.html", [["my-school", "Today", "What is new and what waits. Five tabs for the rest."], ["notices", "Notices", "Their own tab."], ["results", "Results", "Their own tab, with earlier schools too."], ["attendance", "Attendance", "Every day, and her absence notes."], ["absence-new", "I will be absent", "When, why, send."], ["absence-sent", "Where the note is", "Parent first, then the class teacher."], ["guide-absence", "Three people, one note", "What the parent and the teacher see."], ["school-events", "School events", "Only what her school organises."], ["who-can-see", "Who can see my profile", "Organisations are included now."], ["org-view", "What an organisation sees", "It invites her through her school."]]);

// Praavyo's real stylesheet, with the classes these pages use.
const need = createRequire(path.join(root, "apps/pravyo/package.json"));
const postcss = need("postcss"), tailwind = need("@tailwindcss/postcss");
const faces = [400, 500, 600, 700].flatMap((w) => [["latin", "U+0000-00FF,U+2000-206F,U+20AC,U+2122"], ["devanagari", "U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20A8,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF"]].map(([s, r]) => `@font-face{font-family:Mukta;font-weight:${w};src:url(Mukta-${s}-${w}.woff2) format("woff2");unicode-range:${r}}`)).join("\n");
const source = readFileSync(path.join(root, "apps/pravyo/app/globals.css"), "utf8").replace('@import "tailwindcss";', '@import "tailwindcss" source(none);\n@source "../../docs/design/student-experience/pages";\n@source "../../docs/design/student-experience/START-HERE.html";\n@source "../../docs/design/student-experience/DEMO.html";').replace(/@source "[./]+packages\/cas";/, "");
const css = await postcss([tailwind({ base: root, optimize: { minify: true } })]).process(source, { from: path.join(root, "apps/pravyo/design-only.css") });
writeFileSync(P("pages/assets/style.css"), faces + css.css);
console.log(PAGES.length, "screens");

if (process.argv[2] === "pictures") {
  const only = process.argv[3]?.split(",");
  for (const s of ["phone", "computer"]) { if (!only) rmSync(P("pictures", s), { recursive: true, force: true }); mkdirSync(P("pictures", s), { recursive: true }); }
  const port = 9377, dir = path.join(tmpdir(), `praavyo-design-${process.pid}`);
  const edge = spawn("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`, "--hide-scrollbars", "--no-first-run", "about:blank"], { stdio: "ignore" });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  for (let n = 0; n < 60; n++) { try { await fetch(`http://127.0.0.1:${port}/json/version`); break; } catch { await wait(250); } }
  const work = ordered.filter((p) => !only || only.includes(p.id)), wide = [];
  const worker = async () => {
    const t = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
    const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
    let n = 0; const hold = new Map();
    ws.onmessage = ({ data }) => { const m = JSON.parse(data); hold.get(m.id)?.(m.result); hold.delete(m.id); };
    const send = (method, params = {}) => new Promise((r) => { hold.set(++n, r); ws.send(JSON.stringify({ id: n, method, params })); });
    const run = async (expression) => (await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true })).result?.value;
    for (let p; (p = work.shift()); ) for (const [size, width, base, scale] of [["phone", 390, 844, 2], ["computer", 1366, 768, 1]]) {
      if (p.phoneOnly && size === "computer") continue;
      const view = (height) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: false });
      await view(base);
      await send("Page.navigate", { url: pathToFileURL(P("pages", `${p.id}.html`)).href });
      for (let k = 0; k < 80 && !(await run(`document.readyState==="complete"&&location.href.includes("/${p.id}.html")`)); k++) await wait(50);
      await run("document.fonts.ready.then(()=>1)");
      const [h, w] = await run("[document.documentElement.scrollHeight,document.documentElement.scrollWidth]");
      if (w > width) wide.push(`${p.id} ${size} ${w}`);
      if (!p.short) await view(Math.max(h, size === "phone" ? 700 : 600));
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      writeFileSync(P(shot(p, size)), Buffer.from(data, "base64"));
    }
    ws.close();
  };
  await Promise.all([1, 2, 3].map(worker));
  edge.kill(); await wait(500); try { rmSync(dir, { recursive: true, force: true }); } catch {}
  console.log("pictures done; wider than the screen:", wide);
}
