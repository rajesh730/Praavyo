import UserNotification from "@/models/UserNotification";
import { publishRealtimeEvent } from "@/lib/infrastructure/realtimeBus";
import { inquiryAlert, pushSchoolInquiry } from "@/lib/notifications/devicePush";

/**
 * Tell the school about a new inquiry or admission application, everywhere at
 * once (owner, 2026-12-07): a row in its notification bell, an alert and sound
 * in any open dashboard tab (components/school/SchoolInquiryAlert.js), and a
 * notification that rings its phones and laptops.
 *
 * Best-effort and never throws: each part runs even when another fails.
 */
const keyOf = (inquiryId) => `inquiry-${inquiryId}`;

export async function notifySchoolInquiry(inquiry) {
  if (!inquiry?.school) return;
  const id = String(inquiry._id || "");
  const school = String(inquiry.school);
  const alert = inquiryAlert(inquiry);

  try {
    await UserNotification.create({
      targetRole: "SCHOOL_ADMIN",
      recipientUser: school,
      school,
      category: "INQUIRY",
      type: "INQUIRY",
      title: alert.title,
      message: alert.body,
      href: alert.href,
      entityId: id,
      dedupeKey: keyOf(id),
    });
  } catch (error) {
    console.error("[inquiryNotifications] bell row failed:", error.message);
  }

  // Every signed-in school hears this channel, so it carries no details.
  publishRealtimeEvent("school-notifications", { kind: "inquiry-received" });
  await pushSchoolInquiry(inquiry);
}

/** The school opened (or archived) the inquiry, so its bell row is read too. */
export async function markInquiryNotificationRead(inquiryId, userId) {
  try {
    await UserNotification.updateOne(
      { dedupeKey: keyOf(inquiryId), school: userId, "readBy.user": { $ne: userId } },
      { $push: { readBy: { user: userId, userType: "SCHOOL_ADMIN", readAt: new Date() } } }
    );
  } catch (error) {
    console.error("[inquiryNotifications] mark read failed:", error.message);
  }
}
