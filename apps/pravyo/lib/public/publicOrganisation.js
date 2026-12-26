/** The organisations anyone may see: approved, active and not hidden by Super Admin. Without a logo its first letter stands there. */
export const PUBLIC_ORGANISATION = {
  role: "ORGANIZER",
  status: { $in: ["APPROVED", "SUBSCRIBED"] },
  organizationHidden: { $ne: true },
};
