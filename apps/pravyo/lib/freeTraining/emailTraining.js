import { createHash } from "node:crypto";
import { resolveMx } from "node:dns/promises";
import { sendFreeTrainingEmail } from "@/lib/infrastructure/emailService";
import { FREE_TRAINING, phaseAt } from "@/lib/freeTraining/training";
import FreeTrainingList from "@/models/FreeTrainingList";

const _id = FREE_TRAINING.id;
const clean = (email) => String(email || "").trim().toLowerCase();
// The list remembers who was written to, but not the address itself.
const markOf = (email) => createHash("sha256").update(`${_id}:${email}`).digest("hex");

/** Whether mail can arrive there. Letters to dead addresses get Praavyo's own mailbox blocked. */
export async function canReceiveMail(email, lookUp = resolveMx) {
  const [, domain] = /^[^\s@]+@([^\s@]+\.[^\s@.]+)$/.exec(email) || [];
  if (!domain) return false;
  try {
    return (await lookUp(domain)).some(({ exchange }) => exchange && exchange !== ".");
  } catch (error) {
    // No such domain, or no mail there. Any other trouble is ours, not theirs.
    return !["ENOTFOUND", "ENODATA"].includes(error?.code);
  }
}

/** True for the first to ask about this address, ever. */
async function claim(mark) {
  const change = [{ _id, emailed: { $ne: mark } }, { $push: { emailed: mark } }];
  try {
    const { modifiedCount, upsertedCount } = await FreeTrainingList.updateOne(...change, { upsert: true });
    return Boolean(modifiedCount || upsertedCount);
  } catch (error) {
    if (error?.code !== 11000) throw error;
    return Boolean((await FreeTrainingList.updateOne(...change)).modifiedCount);
  }
}

/**
 * The email about the free training, to everyone once and to each new person
 * who joins (owner, 2026-12-28). It is not the welcome email. It stops by
 * itself when registration closes, and never throws: joining must not fail
 * because of it. `people`: [{ email, language }].
 */
export async function emailTraining(people, now = Date.now()) {
  const result = { sent: 0, already: 0, cannotReceive: 0, failed: 0 };
  const phase = phaseAt(now);
  if (phase !== "SOON" && phase !== "OPEN") return result;
  const wanted = new Map();
  for (const { email, language } of people) if (clean(email) && !wanted.has(clean(email))) wanted.set(clean(email), language);
  try {
    let failures = 0;
    for (const [email, language] of wanted) {
      if (!(await canReceiveMail(email))) { result.cannotReceive += 1; continue; }
      const mark = markOf(email);
      if (!(await claim(mark))) { result.already += 1; continue; }
      const { success } = await sendFreeTrainingEmail(email, { language, phase });
      if (success) { result.sent += 1; failures = 0; continue; }
      result.failed += 1;
      failures += 1;
      await FreeTrainingList.updateOne({ _id }, { $pull: { emailed: mark } });
      // The mail server refuses more for now.
      if (failures === 3) break;
    }
  } catch (error) {
    console.error("[freeTraining] email failed:", error.message);
  }
  return result;
}
