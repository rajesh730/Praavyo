/** Tabs of the student's Settings, and the pages inside My Profile. */
export const SETTINGS_PATH = "/student/account";
export const PROFILE_PATH = "/student/journey";
export const settingsTab = (tab) => `${SETTINGS_PATH}?tab=${tab}`;

/** A student who left school has no school tab; their history is in My Profile. */
export function studentSettingsTabs({ lifelong = false } = {}) {
  return [
    ["personal", "Personal info"],
    ...(lifelong ? [] : [["school", "My school"]]),
    ["security", "Security"],
    ["notifications", "Notifications"],
  ];
}

export const PROFILE_SECTIONS = {
  schools: "My schools",
  achievements: "Achievements",
  certificates: "Certificates",
  writing: "Published writing",
  portfolio: "Portfolio",
  talent: "Talent Discovery",
  direction: "My direction",
  best: "My best work",
  recommendations: "Recommendations",
  preview: "What a visitor sees",
  cv: "My CV",
  manage: "Manage profile",
  mistakes: "Mistakes I reported",
};
