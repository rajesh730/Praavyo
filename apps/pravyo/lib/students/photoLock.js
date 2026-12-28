import { LIFELONG_STATUSES } from "@pravyo/db/studentStatus";
import { PHOTO_POINTS } from "@/lib/points/points";
import { studentPoints } from "@/lib/points/studentPoints";

/**
 * A profile picture is a reward: it opens at 100 points (owner, 2026-12-28).
 * A picture a student already has stays, and removing one is always allowed.
 * Students who left school can no longer earn points here, so theirs is open.
 * Returns { points, need } while it is locked, or null.
 */
export async function photoLock(student) {
  if (LIFELONG_STATUSES.includes(student.status)) return null;
  const { total } = await studentPoints(student._id);
  return total >= PHOTO_POINTS ? null : { points: total, need: PHOTO_POINTS };
}

export const lockMessage = ({ points, need }) => `Reach ${need} points to upload your picture. You have ${points}.`;
