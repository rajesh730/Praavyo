// Student writing has no category any more (owner, 2026-12-23): only hashtags.
// Removes the old field from every writing. Shows the count; add --apply to do
// it. The old values are saved first in docs/private/ (never in Git).
// Safe to run again: a site still on older code adds the field to new writing.
import '../shared/load-environment.cjs';
import { mkdirSync, writeFileSync } from "node:fs";
import mongoose from "mongoose";

async function main() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");
  await mongoose.connect(process.env.MONGODB_URI, { bufferCommands: false, serverSelectionTimeoutMS: 15000 });
  const writings = mongoose.connection.db.collection("schoolmagazinearticles");
  const old = { category: { $exists: true } };
  const rows = await writings.find(old).project({ category: 1 }).toArray();
  console.log(`${rows.length} of ${await writings.countDocuments()} writings have a category.`);
  if (!process.argv.includes("--apply")) return console.log("Nothing changed. Add --apply to remove it.");
  if (!rows.length) return;

  const folder = new URL("../../docs/private/", import.meta.url);
  mkdirSync(folder, { recursive: true });
  const file = new URL(`writing-categories-${new Date().toISOString().replace(/[:.]/g, "-")}.json`, folder);
  writeFileSync(file, JSON.stringify(rows.map((row) => ({ _id: String(row._id), category: row.category })), null, 2), { flag: "wx" });
  console.log(`Old values saved: ${file.pathname}`);

  // The raw collection: updatedAt stays, so no writing looks newly edited.
  const result = await writings.updateMany({ _id: { $in: rows.map((row) => row._id) } }, { $unset: { category: "" } });
  console.log(`Removed from ${result.modifiedCount}. Still there: ${await writings.countDocuments(old)}.`);
}

main()
  .catch((error) => { console.error(error.message || error); process.exitCode = 1; })
  .finally(() => mongoose.disconnect().catch(() => {}));
