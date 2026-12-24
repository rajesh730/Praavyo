import mongoose from "mongoose";
import UserNotification from "@/models/UserNotification";
import { pushUserNotifications } from "@/lib/notifications/devicePush";
import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";

/**
 * An organisation's notification bell. Every alert to an organisation is
 * written here first and then rings the device, so a missed ring is not lost.
 * Best-effort: a failed alert never undoes the action behind it.
 */
export const ORGANIZER_NOTIFICATIONS_CHANNEL = "organizer-notifications";
const idOf = (value) => String(value?._id || value || "");
const mine = (organizerId) => ({ targetRole: "ORGANIZER", recipientUser: organizerId, isDeleted: { $ne: true } });

async function ring(rows) {
  publishRealtimeEvent(ORGANIZER_NOTIFICATIONS_CHANNEL, { kind: "organizer-notification" });
  return pushUserNotifications(rows);
}

export async function notifyOrganizer({ organizerId, title, message, href, category = "GENERAL", entityId = "", metadata = {} }) {
  if (!idOf(organizerId)) return { sent: 0 };
  try {
    const rows = await UserNotification.create([{
      targetRole: "ORGANIZER",
      recipientUser: idOf(organizerId),
      category,
      type: category,
      title: String(title).slice(0, 180),
      message: String(message).slice(0, 1000),
      href,
      entityId: idOf(entityId),
      metadata,
    }]);
    return await ring(rows);
  } catch (error) {
    console.error("[organizerInbox] alert failed:", error.message);
    return { sent: 0 };
  }
}

const people = (count) => `${count} ${count === 1 ? "student" : "students"}`;

/**
 * Students joined or left the organisation's event. One line per event grows
 * while it is unread, so fifty students are one alert and one ring.
 */
export async function notifyOrganizerOfEntries({ event, count = 1, left = false }) {
  const organizerId = event?.ownerType === "ORGANIZER" ? idOf(event.ownerId || event.createdBy) : "";
  if (!organizerId || count < 1) return { sent: 0 };
  const eventId = idOf(event);
  const action = left ? "EVENT_ENTRIES_LEFT" : "EVENT_ENTRIES_JOINED";
  const title = (total) => `${people(total)} ${left ? "left" : "joined"} ${event.title || "your event"}`.slice(0, 180);
  try {
    const open = await UserNotification.findOneAndUpdate(
      { ...mine(organizerId), entityId: eventId, "metadata.action": action, status: "UNREAD" },
      { $inc: { "metadata.count": count }, $set: { publishedAt: new Date() } },
      { new: true }
    );
    if (open) {
      await UserNotification.updateOne({ _id: open._id }, { $set: { title: title(open.metadata.count) } });
      publishRealtimeEvent(ORGANIZER_NOTIFICATIONS_CHANNEL, { kind: "organizer-notification" });
      return { sent: 0 };
    }
  } catch (error) {
    console.error("[organizerInbox] entries failed:", error.message);
    return { sent: 0 };
  }
  return notifyOrganizer({
    organizerId,
    category: "EVENT",
    title: title(count),
    message: left ? "They are off the list." : "Open the event to see who is in.",
    href: `/organizer/events/${eventId}/manage?tab=joined`,
    entityId: eventId,
    metadata: { action, count, eventId },
  });
}

export async function listOrganizerNotifications(organizerId, limit = 20) {
  const [rows, unreadCount] = await Promise.all([
    UserNotification.find(mine(organizerId)).select("title message href category status publishedAt").sort({ publishedAt: -1 }).limit(limit).lean(),
    UserNotification.countDocuments({ ...mine(organizerId), status: "UNREAD" }),
  ]);
  return {
    notifications: rows.map((row) => ({
      id: idOf(row),
      noticeType: row.category || "GENERAL",
      title: row.title,
      message: row.message || "",
      href: row.href || "",
      publishedAt: row.publishedAt,
      event: null,
      isRead: row.status !== "UNREAD",
    })),
    unreadCount,
  };
}

export async function markOrganizerNotifications(organizerId, { action = "read", ids = [], all = false, about = [], entityId = "" } = {}) {
  const unread = action === "unread";
  // `about`: the screen that shows this news was opened.
  const chosen = about.length
    ? { "metadata.action": { $in: about }, ...(entityId ? { entityId } : {}) }
    : all ? {} : { _id: { $in: ids.filter((id) => mongoose.isValidObjectId(id)) } };
  await UserNotification.updateMany({ ...mine(organizerId), ...chosen }, { $set: unread ? { status: "UNREAD", readAt: null } : { status: "READ", readAt: new Date() } });
  return { unreadCount: await UserNotification.countDocuments({ ...mine(organizerId), status: "UNREAD" }) };
}
