// Small building parts for the mock-ups. They use Praavyo's real styles (globals.css).
import { readFileSync } from "node:fs";
const ICONS = new URL("../../../../node_modules/lucide-react/dist/esm/icons/", import.meta.url);
const cache = new Map();
export function i(name, cls = "", size = "") {
  if (!cache.has(name)) {
    const src = readFileSync(new URL(`${name}.js`, ICONS), "utf8");
    const at = src.indexOf("const __iconNode = ") + 19;
    const node = Function(`return ${src.slice(at, src.indexOf("];\n", at) + 1)}`)();
    cache.set(name, node.map(([tag, { key, ...a }]) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join(""));
  }
  return `<svg class="lucide ${cls}" ${size ? `style="width:${size}px;height:${size}px"` : ""} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${cache.get(name)}</svg>`;
}
export const PAGES = [];
export const page = (id, o) => PAGES.push({ id, kind: "app", state: "Changed", notes: [], ...o });

/* ---- pictures ---- */
export const face = (size = 96, cls = "") => `<svg class="shrink-0 rounded-full border-4 border-white ${cls}" width="${size}" height="${size}" viewBox="0 0 96 96" role="img" aria-label="Sita Sharma"><rect width="96" height="96" fill="#dbe6f6"/><path d="M22 92V44c0-18 11-29 26-29s26 11 26 29v48z" fill="#1d1a1f"/><path d="M14 96c2-17 15-24 34-24s32 7 34 24z" fill="#0d4093"/><path d="M39 62h18v13c-4 6-14 6-18 0z" fill="#c98d68"/><ellipse cx="48" cy="47" rx="17" ry="20" fill="#dba27c"/><path d="M30 45c1-15 8-21 18-21s17 6 18 21c-5-4-10-8-13-14-5 7-13 12-23 14z" fill="#1d1a1f"/><circle cx="41" cy="48" r="2" fill="#1d1a1f"/><circle cx="55" cy="48" r="2" fill="#1d1a1f"/><path d="M42 56c3 4 9 4 12 0" stroke="#8d4a33" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
export const letter = (l, size = 44) => `<span class="grid shrink-0 place-items-center rounded-full bg-brand-soft font-semibold text-brand-strong" style="width:${size}px;height:${size}px">${l}</span>`;
export const thumb = (kind) => `<span class="grid h-14 w-[4.5rem] shrink-0 place-items-center overflow-hidden rounded-control border border-line ${{ cert: "bg-accent-soft", plant: "bg-success-soft", water: "bg-brand-soft", text: "bg-surface-2", award: "bg-accent-soft", course: "bg-brand-soft" }[kind]}">${{
  cert: `<svg width="52" height="38" viewBox="0 0 52 38"><rect x="1" y="1" width="50" height="36" rx="2" fill="#fff" stroke="#b87400" stroke-width="1.6"/><path d="M14 9h24M10 16h32M17 21h18" stroke="#c3cedd" stroke-width="2"/><circle cx="26" cy="28" r="4.5" fill="#fbab00"/></svg>`,
  plant: `<svg width="44" height="44" viewBox="0 0 44 44"><path d="M13 29h18l-3 12H16z" fill="#b87400"/><path d="M22 29V13" stroke="#17803d" stroke-width="2.5"/><path d="M22 20C10 21 7 13 7 9c9 0 15 3 15 11zM22 16c0-8 6-12 15-12 0 6-4 13-15 12z" fill="#17803d"/></svg>`,
  water: i("droplets", "text-brand", 26), text: i("feather", "text-muted", 24), award: i("trophy", "text-accent", 24), course: i("book-open", "text-brand", 24) }[kind]}</span>`;

/* ---- labels: where a record comes from ---- */
export const L = {
  school: `<span class="badge badge-brand">${i("school")} Issued by school</span>`,
  org: `<span class="badge badge-brand">${i("building-2")} Issued by organiser</span>`,
  praavyo: `<span class="badge badge-brand">${i("badge-check")} Issued by Praavyo</span>`,
  teacher: `<span class="badge badge-success">${i("check")} Verified by teacher</span>`,
  me: `<span class="badge badge-neutral">Added by me</span>`,
  student: `<span class="badge badge-neutral">Added by student</span>`,
  wait: `<span class="badge badge-warning">${i("clock")} Waiting for teacher</span>`,
};
export const badge = (tone, text, icon) => `<span class="badge badge-${tone}">${icon ? i(icon) : ""}${text}</span>`;

/* ---- parts ---- */
export const btn = (text, href, tone = "primary", icon = "", extra = "") => `<a href="${href ? `${href}.html` : "#"}" class="btn btn-${tone} ${extra}">${icon ? i(icon) : ""}${text}</a>`;
export const card = (html, cls = "p-4") => `<section class="card ${cls}">${html}</section>`;
export const sec = (title, { icon, add, all, body, id = "" }) => `<section ${id ? `id="${id}"` : ""} class="card overflow-hidden"><div class="flex items-center gap-2.5 px-4 pb-1 pt-3.5">${i(icon, "text-brand", 20)}<h2 class="min-w-0 flex-1">${title}</h2>${add ? `<a href="${add}.html" class="btn btn-soft btn-sm">${i("plus")} Add</a>` : ""}</div><div class="divide-y divide-line px-4">${body}</div>${all ? `<a href="${all[1]}.html" class="flex items-center justify-center gap-1 border-t border-line py-3 text-sm font-semibold text-brand-strong">${all[0]} ${i("chevron-right", "", 16)}</a>` : ""}</section>`;
export const item = ({ pic, title, sub, label = "", text = "", href, menu }) => `<div class="flex items-start gap-3 py-3.5">${pic ? thumb(pic) : ""}<div class="min-w-0 flex-1"><h3 class="leading-snug">${href ? `<a href="${href}.html" class="text-ink">${title}</a>` : title}</h3>${sub ? `<p class="text-sm text-muted">${sub}</p>` : ""}${text ? `<p class="mt-1 text-sm text-body">${text}</p>` : ""}${label ? `<p class="mt-1.5 flex flex-wrap gap-1.5">${label}</p>` : ""}</div>${menu ? `<a href="${menu}.html" class="btn-icon btn-ghost btn-sm -mr-2" aria-label="Options">${i("ellipsis")}</a>` : ""}</div>`;
export const row = (icon, title, sub, href, end = "") => `<a class="list-row" href="${href || "#"}${href ? ".html" : ""}">${icon.startsWith("<") ? icon : i(icon)}<span class="min-w-0 flex-1"><span class="block font-medium leading-snug">${title}</span>${sub ? `<span class="block text-sm text-muted">${sub}</span>` : ""}</span>${end}${i("chevron-right")}</a>`;
export const list = (...rows) => `<div class="list">${rows.join("")}</div>`;
export const head = (t, right = "") => `<div class="mb-2 flex items-center justify-between gap-3"><h2>${t}</h2>${right}</div>`;
export const link = (t, href) => `<a class="text-sm font-semibold text-brand-strong" href="${href}.html">${t}</a>`;
export const tabs = (...t) => `<div class="tabs">${t.map(([n, href, on]) => `<a class="tab ${on ? "is-active" : ""}" href="${href}.html">${n}</a>`).join("")}</div>`;
export const field = (label, value = "", { area, ph = "", type = "text", hint = "", off } = {}) => `<label class="block"><span class="label">${label}</span>${area ? `<textarea class="input" rows="${area}" placeholder="${ph}">${value}</textarea>` : `<input class="input" type="${type}" value="${value}" placeholder="${ph}" ${off ? "disabled" : ""}>`}${hint ? `<span class="mt-1 block text-xs text-muted">${hint}</span>` : ""}</label>`;
export const say = (tone, icon, html) => `<div class="flex items-start gap-2.5 rounded-card border p-3 text-sm text-ink ${{ info: "border-brand-line bg-brand-soft", good: "border-success-line bg-success-soft", wait: "border-warning-line bg-warning-soft", bad: "border-danger-line bg-danger-soft" }[tone]}">${i(icon, "mt-0.5 shrink-0", 18)}<div class="min-w-0 flex-1">${html}</div></div>`;
export const title = (t, right = "") => `<div class="flex flex-wrap items-center justify-between gap-3"><h1>${t}</h1>${right}</div>`;
export const facts = (...f) => `<dl class="divide-y divide-line text-sm">${f.map(([k, v]) => `<div class="flex justify-between gap-4 py-2.5"><dt class="text-muted">${k}</dt><dd class="text-right font-medium text-ink">${v}</dd></div>`).join("")}</dl>`;
export const date = (d, m) => `<span class="grid h-14 w-12 shrink-0 place-content-center rounded-control bg-brand-soft text-center leading-none text-brand-strong"><strong class="text-xl">${d}</strong><span class="mt-0.5 text-xs font-semibold">${m}</span></span>`;
export const ev = ({ d, m, t, by, when, tone, status, note = "", action = "" }) => `<article class="card p-3.5"><div class="flex gap-3">${date(d, m)}<div class="min-w-0 flex-1"><h3 class="leading-snug">${t}</h3><p class="text-sm text-muted">${by}</p><p class="text-sm">${when}</p><p class="mt-1.5">${badge(tone, status)}</p></div></div>${note ? `<p class="mt-2.5 text-sm">${note}</p>` : ""}${action ? `<div class="mt-3 flex gap-2 [&>.btn]:flex-1">${action}</div>` : ""}</article>`;
export const sheet = (t, html, close = "my-profile") => `<div class="modal-overlay"><div class="modal-panel"><div class="options-head"><p>${t}</p><a href="${close}.html" class="btn-icon btn-ghost btn-sm" aria-label="Close">${i("x")}</a></div><div class="space-y-3 pt-2">${html}</div></div></div>`;
export const opt = (icon, t, sub, href, danger) => `<a href="${href}.html" class="option !min-h-14 ${danger ? "is-danger" : ""}">${i(icon)}<span><span class="block">${t}</span>${sub ? `<span class="block text-xs font-normal text-muted">${sub}</span>` : ""}</span></a>`;

/* ---- the frame around every screen ---- */
const MENU = {
  school: [["Read and learn", [["Wall", "wall", "newspaper"], ["Praavyo Khoj", "khoj", "book-open-text"], ["Learn with video", "learn", "lightbulb"], ["Magazine", "magazine", "book-open"], ["Events", "events", "calendar-days"]]], ["Me", [["My Profile", "my-profile", "user-round"], ["My Writing", "my-writing", "feather"], ["My School", "my-school", "school"], ["Settings", "settings-personal", "settings"]]]],
  none: [["Read and learn", [["Wall", "wall", "newspaper"], ["Praavyo Khoj", "khoj", "book-open-text"], ["Learn with video", "learn", "lightbulb"], ["Magazine", "magazine", "book-open"], ["Events", "events", "calendar-days"]]], ["Me", [["My Profile", "my-profile", "user-round"], ["My Writing", "my-writing", "feather"], ["Notices", "notices", "bell"], ["Settings", "settings-personal", "settings"]]]],
  left: [["My record", [["My Profile", "graduate-profile", "user-round"], ["My Results", "results", "clipboard-check"], ["Settings", "settings-personal", "settings"]]]],
};
const TABS = {
  school: [["Wall", "wall", "newspaper"], ["Khoj", "khoj", "book-open-text"], ["My School", "my-school", "school"], ["My Profile", "my-profile", "user-round"]],
  none: [["Wall", "wall", "newspaper"], ["Khoj", "khoj", "book-open-text"], ["Events", "events", "calendar-days"], ["My Profile", "my-profile", "user-round"]],
  left: [["My Profile", "graduate-profile", "user-round"], ["My Results", "results", "clipboard-check"], ["Settings", "settings-personal", "settings"]],
};
const LAPTOP = {
  school: [["Wall", "wall", "newspaper"], ["Khoj", "khoj", "book-open-text"], ["Learn", "learn", "lightbulb"], ["Events", "events", "calendar-days"], ["My School", "my-school", "school"]],
  none: [["Wall", "wall", "newspaper"], ["Khoj", "khoj", "book-open-text"], ["Learn", "learn", "lightbulb"], ["Events", "events", "calendar-days"]],
  left: [["My Results", "results", "clipboard-check"], ["Settings", "settings-personal", "settings"]],
};
const topbar = (p, who, name) => {
  const mine = ["my-profile", "graduate-profile", "my-writing", "settings-personal"].includes(p.tab);
  const one = (n, h, pic, on) => `<a href="${h}.html" class="flex h-full min-w-20 flex-col items-center justify-center gap-0.5 border-b-4 px-2 text-xs text-white ${on ? "border-marigold font-bold" : "border-transparent"}">${pic}${n}</a>`;
  return `<header class="sticky top-0 z-40 hidden bg-bar lg:block"><div class="mx-auto flex h-16 max-w-6xl items-center gap-5"><a href="wall.html" class="bar-logo"><img src="assets/icon.png" alt="Praavyo"></a><span class="flex h-10 w-64 items-center gap-2 rounded-control px-3 text-sm text-white" style="background:rgb(255 255 255 / .13)">${i("search", "", 17)} Search writing and schools</span><nav class="ml-auto flex h-full">${LAPTOP[who].map(([n, h, ic]) => one(n, h, i(ic, "", 22), p.tab === h && !mine)).join("")}${who === "left" ? "" : one("Alerts", "alerts", `<span class="relative">${i("bell", "", 22)}<span class="count-badge absolute -right-2.5 -top-1.5">2</span></span>`, p.id === "alerts")}${who === "left" ? "" : one("More", "more", i("ellipsis", "", 22), p.tab === "more")}${one("Me", who === "left" ? "graduate-profile" : "my-profile", name === "Sita Sharma" ? face(24, "!border-0") : `<span class="grid h-6 w-6 place-items-center rounded-full bg-white text-xs font-bold text-brand-strong">${name[0]}</span>`, mine)}</nav></div></header>`;
};
export function frame(p) {
  const who = p.who || "school";
  const sub = p.sub || { school: "Student, Green Village School", none: "Student", left: "Graduate" }[who];
  const name = p.name || "Sita Sharma";
  const open = p.id === "more";
  const menu = MENU[who].map(([t, links]) => `<p class="nav-section">${t}</p><div class="nav-grid">${links.map(([n, h, ic]) => `<a href="${h}.html" class="nav-item ${h === p.tab ? "is-active" : ""}"><span class="nav-icon">${i(ic)}</span><span class="nav-label">${n}</span></a>`).join("")}</div>`).join("");
  const tab = ([n, h, ic]) => `<a href="${h}.html" class="tabbar-item ${!open && h === p.tab ? "is-active" : ""}"><span class="tabbar-icon">${i(ic)}</span>${n}</a>`;
  return `<div class="min-h-dvh" style="--sidebar-w:0rem">${topbar(p, who, name)}<aside class="app-sidebar lg:!hidden" data-open="${open}"><div class="app-sidebar-head"><span class="bar-logo border border-line"><img src="assets/icon.png" alt=""></span><strong class="text-lg text-ink">Praavyo</strong></div><nav class="app-sidebar-nav">${menu}</nav><div class="app-sidebar-foot"><a class="nav-item" href="sign-in.html">${i("log-out")} Sign out</a></div></aside>
  <div class="app-main"><header class="app-topbar lg:!hidden">${p.back ? `<a href="${p.back}.html" class="bar-back" aria-label="Go back">${i("arrow-left")}</a>` : `<span class="bar-logo lg:!hidden"><img src="assets/icon.png" alt=""></span>`}<div class="min-w-0 flex-1"><p class="bar-title">${name}</p><p class="bar-sub">${sub}</p></div>${who === "left" ? "" : `<div class="bar-action"><div><a href="alerts.html" class="btn btn-secondary relative" aria-label="Alerts">${i("bell")}<span class="count-badge absolute -right-0.5 -top-0.5">2</span></a></div></div>`}</header>
  <main class="min-h-dvh"><div class="app-frame"><div class="mx-auto ${p.wide ? "max-w-6xl" : "max-w-2xl"} space-y-4">${p.body}</div></div></main></div>
  <nav class="tabbar">${TABS[who].map(tab).join("")}${who === "left" ? "" : `<a href="more.html" class="tabbar-item ${open || p.tab === "more" ? "is-active" : ""}"><span class="tabbar-icon">${i("ellipsis")}</span>More</a>`}</nav>${p.sheet || ""}</div>`;
}
export const outside = (p) => `<header class="border-b border-line bg-surface"><div class="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5"><img src="assets/logo.png" alt="Praavyo" class="h-9 w-auto"><span class="flex-1"></span>${p.bar ? p.bar : p.org ? `<strong class="text-ink">Himal Art Centre</strong>${badge("success", "Approved organisation", "badge-check")}` : btn("Sign in", "sign-in", "secondary", "", "btn-sm")}</div></header><main class="mx-auto ${p.wide ? "max-w-6xl" : "max-w-md"} space-y-4 px-4 py-5">${p.body}</main>${p.foot === false ? "" : `<footer class="px-4 py-8 text-center text-sm text-muted">Made with Praavyo</footer>`}`;
export const guide = (p) => `<main class="mx-auto max-w-5xl space-y-5 p-5 lg:p-8">${p.body}</main>`;
