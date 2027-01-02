// Rules every screen follows, so a phone shows all of it. They are checked in
// the code itself, because a new screen is easily made without them.
import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const root = resolve(__dirname, "../../../..");
const folders = ["apps/pravyo/app", "apps/pravyo/components", "packages/cas/components", "packages/platform/components"];

const filesIn = (folder) => readdirSync(join(root, folder), { withFileTypes: true, recursive: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith(".js"))
  .map((entry) => join(entry.parentPath, entry.name));
const existing = folders.filter((folder) => { try { return readdirSync(join(root, folder)); } catch { return false; } });
const lines = existing.flatMap(filesIn).flatMap((file) =>
  readFileSync(file, "utf8").split(/\r?\n/).map((text, at) => ({ text, at: `${relative(root, file).replaceAll("\\", "/")}:${at + 1}` })));
const where = (pattern) => lines.filter(({ text }) => pattern.test(text) && !/^\s*(\/\/|\*|\/\*)/.test(text)).map(({ at }) => at);

it("reads the screens", () => {
  expect(lines.length).toBeGreaterThan(20000);
});

it("never cuts off a row of tabs or choices: they wrap, they do not scroll sideways", () => {
  expect(where(/(role="(tablist|group)"|<nav\b|className="tabs).*overflow-x-auto|overflow-x-auto.*(role="(tablist|group)"|scrollbar-hidden|-webkit-scrollbar)/)).toEqual([]);
});

it("draws a row of tabs as tabs, not as a wall of big buttons", () => {
  const asButtons = /(role="tab"|aria-current=\{)(?:(?!className=)[\s\S]){0,400}className=(\{`|")btn\b/;
  const files = [...new Set(lines.map(({ at }) => at.replace(/:\d+$/, "")))];
  expect(files.filter((file) => asButtons.test(readFileSync(join(root, file), "utf8")))).toEqual([]);
});

it("names the steps of a form without a number, so five of them fit side by side", () => {
  const files = [...new Set(where(/className="steps/).map((at) => at.replace(/:\d+$/, "")))];
  expect(files.length).toBeGreaterThan(3);
  expect(files.filter((file) => /aria-current=\{[^}]*"step"[^}]*\}\s*>\s*(\{index \+ 1\}|\d)\./.test(readFileSync(join(root, file), "utf8")))).toEqual([]);
});

it("draws every choice between screens as the shared tabs", () => {
  const files = [...new Set(lines.map(({ at }) => at.replace(/:\d+$/, "")))];
  const drawsItsOwn = (code) => /aria-pressed=\{activeTab\b/.test(code)
    || [...code.matchAll(/role="tab"/g)].some(({ index }) => !/className=(\{`|")tab\b/.test(code.slice(index, index + 420)));
  expect(files.filter((file) => drawsItsOwn(readFileSync(join(root, file), "utf8")))).toEqual([]);
});

it("asks and tells in Praavyo's own box, not in the browser's grey one", () => {
  expect(where(/window\.(alert|confirm|prompt)\(/)).toEqual([]);
});

it("asks for a day with Praavyo's own calendar, which knows the Nepali one", () => {
  // The book page a school prints has empty lines for the date; nothing is asked there.
  expect(where(/type="date(time-local)?"(?!.*\bdisabled\b(?!=))/)).toEqual([]);
});

it("opens every box as the shared sheet, which a phone shows from the bottom", () => {
  expect(where(/fixed inset-0\b.*\bflex\b.*\bjustify-center/)).toEqual([]);
});

it("does not draw a tick box with its sentence as a button, which cannot wrap", () => {
  expect(where(/<label\b[^>]*className="[^"]*\bbtn\b[^"]*\bitems-start\b/)).toEqual([]);
});

it("writes a sentence as text, not as a badge, which stays on one line", () => {
  expect(where(/<p\b[^>]*className="[^"]*\bbadge\b/)).toEqual([]);
});

it("does not wrap the pages of a list in a box of its own, which stays behind empty", () => {
  const files = [...new Set(lines.map(({ at }) => at.replace(/:\d+$/, "")))];
  expect(files.filter((file) => /<div className="[^"]*\bp[bxy]?-\d[^"]*">\s*<PaginationControls/.test(readFileSync(join(root, file), "utf8")))).toEqual([]);
});

it("gives every table of records a layout for a phone", () => {
  // A printed card is made smaller as a whole; the other three have few enough columns.
  const fits = /components\/report\/|InternalGradingScale\.js|SchoolAttendanceMonth\.js|components\/cas\/Report\.js/;
  const forPhone = /phone-rows|cas-table|isPhone|hidden [^"]*sm:block|hidden [^"]*md:table|sm:table-cell/;
  const files = [...new Set(where(/<table\b/).map((at) => at.replace(/:\d+$/, "")))];
  expect(files.filter((file) => !fits.test(file) && !forPhone.test(readFileSync(join(root, file), "utf8")))).toEqual([]);
});

it("keeps the dot between two facts at the end of its line, so no line starts with it", () => {
  // Write "\\u00a0· " in a text and "&nbsp;· " between tags. A certificate or report card keeps its own format.
  expect(where(/ · /).filter((at) => !/^apps\/pravyo\/app\/(api|certificates)\/|\/components\/(certificates|report)\//.test(at))).toEqual([]);
});

it("cuts a long text to a few lines only where that works", () => {
  // "block" or "flex" beside "line-clamp-2" wins, and the whole text shows.
  const display = /(^|\s)(block|inline|inline-block|flex|inline-flex|grid)(\s|$)/;
  const uncut = (text) => [...text.matchAll(/className=(?:"([^"]*)"|\{`((?:\$\{[^}]*\}|[^`])*)`\})/g)].some(([, plain, template = ""]) => {
    const written = plain ?? template.replace(/\$\{[^}]*\}/g, " ");
    const choices = [...template.matchAll(/"([^"]*)"/g)].map(([, choice]) => choice);
    if (!/line-clamp-\d/.test(plain ?? template)) return false;
    return display.test(written) || choices.some((choice) => /line-clamp-\d/.test(choice) && display.test(choice));
  });
  expect(lines.filter(({ text }) => uncut(text)).map(({ at }) => at)).toEqual([]);
});

it("lets a small box fill the width of a phone", () => {
  expect(where(/modal-(panel|sheet)[^"`]* max-w-(sm|md|lg|xl)\b/)).toEqual([]);
});
