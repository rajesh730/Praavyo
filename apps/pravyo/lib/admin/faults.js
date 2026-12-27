import Fault from "@pravyo/db/models/Fault";
import { APIError } from "@/lib/infrastructure/apiResponse";

const show = ({ _id, ...fault }) => ({ id: _id, ...fault });

/** Super Admin's Fault Report: the newest first, open and fixed. */
export async function faultsForAdmin() {
  const [open, fixed] = await Promise.all([
    Fault.find({ fixedAt: null }).sort({ lastAt: -1 }).limit(200).lean(),
    Fault.find({ fixedAt: { $ne: null } }).sort({ fixedAt: -1 }).limit(100).lean(),
  ]);
  return { open: open.map(show), fixed: fixed.map(show) };
}

/** Marked as fixed, or open again. If it happens again it opens by itself. */
export async function setFaultFixed({ id, fixed } = {}) {
  if (!/^[0-9a-f]{40}$/.test(String(id)) || typeof fixed !== "boolean") throw new APIError("Choose a fault", 400, "VALIDATION_ERROR");
  const { matchedCount } = await Fault.updateOne({ _id: id }, { $set: { fixedAt: fixed ? new Date() : null } });
  if (!matchedCount) throw new APIError("This fault is no longer in the list", 404, "NOT_FOUND");
}
