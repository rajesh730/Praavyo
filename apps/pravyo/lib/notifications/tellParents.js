import Parent from "@pravyo/db/models/Parent";
import ParentStudentLink from "@pravyo/db/models/ParentStudentLink";
import { createParentNotificationsForTargets } from "@pravyo/platform/parentNotifications";
import { createTranslator, parentLanguage } from "@/lib/parents/parentI18n";

/** Parents of this student with a working account and this permission from the school. */
export async function parentsWho(studentId, permission) {
  const links = await ParentStudentLink.find({ student: studentId, status: "ACTIVE", [permission]: true }).select("parent").lean();
  if (!links.length) return [];
  return Parent.find({ _id: { $in: links.map((link) => link.parent) }, status: "ACTIVE", accessState: "ACTIVATED", isDeleted: { $ne: true } }).select("preferences").lean();
}

/** One alert for each of them, in their own language. `title` and `body` are keys of parentI18n. Never throws. */
export async function tellParents({ studentId, permission, title, body, params = {}, ...alert }) {
  try {
    const parents = await parentsWho(studentId, permission);
    const targets = parents.map((parent) => {
      const t = createTranslator(parentLanguage(parent.preferences));
      return { parentId: parent._id, studentId, title: t(title, params), body: t(body, params) };
    });
    return await createParentNotificationsForTargets({ targets, ...alert, enforceCategoryPermission: false });
  } catch (error) {
    console.error("[tellParents]", error.message);
    return { sent: 0 };
  }
}
