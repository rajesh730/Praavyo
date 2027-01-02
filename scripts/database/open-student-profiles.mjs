// Student profiles are open on Praavyo by default (owner, 2027-01-02). New
// students start that way; this opens the older ones, for signed-in people only.
// `--without-school`: only students who joined alone (owner, 2027-01-02: leave
// students of a school as they are). Shows the counts; add --apply to do it, after the students were told.
//
// Only profiles nobody ever decided about. Left closed and counted: whoever
// chose "Only me", and whoever saved their profile before choices were dated,
// because that may have been a choice too. They are asked on their Wall.
// The opened ids are saved in docs/private/ (never in Git); to take it back:
//   --undo <that file>      closes those the student has not decided about since
import '../shared/load-environment.cjs';
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { HIDDEN_FROM_PUBLIC_STATUSES } from "@pravyo/db/studentStatus";

const STATUS = process.argv.includes("--without-school") ? "INDEPENDENT" : { $nin: HIDDEN_FROM_PUBLIC_STATUSES };
const CLOSED = { isDeleted: { $ne: true }, status: STATUS, "publicProfile.visibility": { $in: [null, "PRIVATE"] } };
const NEVER_DECIDED = { ...CLOSED, "publicProfile.chosenAt": null, "publicProfile.updatedAt": null, "publicProfile.internet": null };

async function main() {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");
  await mongoose.connect(process.env.MONGODB_URI, { bufferCommands: false, serverSelectionTimeoutMS: 15000 });
  const students = mongoose.connection.db.collection("students");

  const undo = process.argv.indexOf("--undo");
  if (undo > 0) {
    const ids = JSON.parse(readFileSync(process.argv[undo + 1], "utf8")).map((id) => new mongoose.Types.ObjectId(id));
    const back = await students.updateMany({ _id: { $in: ids }, "publicProfile.openByDefault": true }, { $set: { "publicProfile.visibility": "PRIVATE" }, $unset: { "publicProfile.openByDefault": "" } });
    return console.log(`Closed again: ${back.modifiedCount} of ${ids.length}.`);
  }

  const rows = await students.find(NEVER_DECIDED).project({ _id: 1 }).toArray();
  console.log(`Closed profiles: ${await students.countDocuments(CLOSED)}. Nobody ever decided about ${rows.length} of them.`);
  if (!process.argv.includes("--apply")) return console.log("Nothing changed. Add --apply to open these.");
  if (!rows.length) return;

  const folder = new URL("../../docs/private/", import.meta.url);
  mkdirSync(folder, { recursive: true });
  const file = new URL(`opened-profiles-${new Date().toISOString().replace(/[:.]/g, "-")}.json`, folder);
  writeFileSync(file, JSON.stringify(rows.map((row) => String(row._id))), { flag: "wx" });
  console.log(`Saved: ${fileURLToPath(file)}`);
  // The same condition again: someone may have chosen in the meantime.
  const result = await students.updateMany({ ...NEVER_DECIDED, _id: { $in: rows.map((row) => row._id) } }, { $set: { "publicProfile.visibility": "PRAAVYO", "publicProfile.openByDefault": true } });
  console.log(`Opened: ${result.modifiedCount}.`);
}

main()
  .catch((error) => { console.error(error.message || error); process.exitCode = 1; })
  .finally(() => mongoose.disconnect().catch(() => {}));
