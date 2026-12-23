/** Tabs of the teacher's Settings, and the pages inside My Profile. */
export const TEACHER_SETTINGS_PATH = "/teacher/settings";
export const TEACHER_PROFILE_PATH = "/teacher/journey";

/** A teacher at no school has no school alerts to switch on. */
export function teacherSettingsTabs({ lifelong = false } = {}) {
  return [
    ["personal", "Personal info"],
    ["security", "Security"],
    ...(lifelong ? [] : [["notifications", "Notifications"]]),
  ];
}

export const TEACHER_PROFILE_SECTIONS = {
  schools: "My schools",
  certificates: "Certificates",
  portfolio: "Portfolio",
  share: "Share with a school",
  manage: "Manage profile",
};
