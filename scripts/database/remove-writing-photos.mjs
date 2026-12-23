// Student writing has one picture, its cover (owner, 2026-12-23): the extra
// photos are gone. Removes the old field from every writing. Shows the count;
// add --apply to do it. The old values are saved first in docs/private/ (never
// in Git), and a writing with photos but no cover keeps its first photo as the
// cover. Uploaded files are not deleted.
// Safe to run again: a site still on older code adds the field to new writing.
import '../shared/load-environment.cjs';
import { mkdirSync, writeFileSync } from "node:fs";
import mongoose from "mongoose";

async function main() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");
  await mongoose.connect(process.env.MONGODB_URI, { bufferCommands: false, serverSelectionTimeoutMS: 15000 });
  const writings = mongoose.connection.db.collection("schoolmagazinearticles");
  const old = { images: { $exists: true } };
  const rows = await writings.find(old).project({ images: 1, coverImage: 1 }).toArray();
  const withPhotos = rows.filter((row) => row.images?.length);
  console.log(`${rows.length} of ${await writings.countDocuments()} writings have the field, ${withPhotos.length} with photos.`);
  if (!process.argv.includes("--apply")) return console.log("Nothing changed. Add --apply to remove it.");
  if (!rows.length) return;

  if (withPhotos.length) {
    const folder = new URL("../../docs/private/", import.meta.url);
    mkdirSync(folder, { recursive: true });
    const file = new URL(`writing-photos-${new Date().toISOString().replace(/[:.]/g, "-")}.json`, folder);
    writeFileSync(file, JSON.stringify(withPhotos, null, 2), { flag: "wx" });
    console.log(`Old values saved: ${file.pathname}`);
  }

  // The raw collection: updatedAt stays, so no writing looks newly edited.
  const result = await writings.bulkWrite(
    rows.map((row) => {
      const first = row.images?.find((image) => image?.url);
      const cover = !row.coverImage?.url && first ? { asset: first.asset, url: first.url, altText: first.altText || "" } : null;
      return {
        updateOne: { filter: { _id: row._id }, update: { $unset: { images: "" }, ...(cover ? { $set: { coverImage: cover } } : {}) } },
      };
    })
  );
  console.log(`Removed from ${result.modifiedCount}. Still there: ${await writings.countDocuments(old)}.`);
}

main()
  .catch((error) => { console.error(error.message || error); process.exitCode = 1; })
  .finally(() => mongoose.disconnect().catch(() => {}));
