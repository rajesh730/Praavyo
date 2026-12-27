// Turns docs/praavyo-desk/posts-*.md and quotes-*.md into readyPosts.js and readyQuotes.js in apps/pravyo/lib/desk.
//   node scripts/maintenance/desk-posts.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const at = (path) => fileURLToPath(new URL(`../../${path}`, import.meta.url));
const FOLDER = at("docs/praavyo-desk/");
/** These columns stand after every second post of the others. */
const MIXED_IN = ["AI and You", "Living Together", "You Can Do It"];

const both = (text = "") => {
  const [en = "", ne = ""] = text.split(" / ");
  return { en: en.trim(), ne: ne.trim() };
};

function read(block) {
  const [head, ...rest] = block.split("\n");
  const [day, column, ...title] = head.split(" | ");
  const parts = Object.fromEntries(rest.join("\n").split(/^\*\*(?=(?:EN|NE|Answer|Your turn):\*\*)/m).slice(1).map((part) => {
    const [name, text] = part.split(/:\*\*/, 2);
    return [name, text.trim()];
  }));
  const post = { ready: Number(day), column: column.trim(), title: title.join(" | ").trim(), en: parts.EN, ne: parts.NE, task: both(parts["Your turn"]), answer: both(parts.Answer) };
  if (!post.ready || !post.en || !post.ne || !post.task.en || !post.task.ne) throw new Error(`Something is missing in: ${head}`);
  return post;
}

const posts = readdirSync(FOLDER).filter((name) => /^posts-.*\.md$/.test(name)).sort()
  .flatMap((name) => readFileSync(FOLDER + name, "utf8").replaceAll("\r", "").split(/^## Day /m).slice(1).map(read));
const others = posts.filter(({ column }) => !MIXED_IN.includes(column));
const mixed = posts.filter(({ column }) => MIXED_IN.includes(column));
const inOrder = others.flatMap((post, index) => (index % 2 ? [post, mixed.shift()] : [post])).filter(Boolean).concat(mixed);

writeFileSync(at("apps/pravyo/lib/desk/readyPosts.js"), `// Made by scripts/maintenance/desk-posts.mjs from docs/praavyo-desk. Change the posts there.\nexport const READY_POSTS = ${JSON.stringify(inOrder, null, 1)};\n`);

const quotes = readdirSync(FOLDER).filter((name) => /^quotes-.*\.md$/.test(name)).sort()
  .flatMap((name) => [...readFileSync(FOLDER + name, "utf8").matchAll(/^\| *(\d+) *\|([^|]+)\|([^|]+)\|([^|]+)\|/gm)])
  .map(([, number, look, en, ne]) => ({ ready: Number(number), look: look.trim(), en: en.trim(), ne: ne.trim() }));
writeFileSync(at("apps/pravyo/lib/desk/readyQuotes.js"), `// Made by scripts/maintenance/desk-posts.mjs from docs/praavyo-desk. Change the quotes there.\nexport const READY_QUOTES = [\n${quotes.map((one) => `  ${JSON.stringify(one)},`).join("\n")}\n];\n`);
console.log(`${inOrder.length} posts and ${quotes.length} quotes written`);
