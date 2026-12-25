// Settings: one row of tabs for every user, drawn the same way.
jest.mock("@/lib/client/useWorkIndicators", () => ({ __esModule: true, default: () => ({ getCount: () => 0, getIndicator: () => null }) }));
import ScreenTabs from "@/components/navigation/ScreenTabs";
import SettingsTabs from "@/components/navigation/SettingsTabs";
import { SCHOOL_NAV_LINKS, isNavLinkActive } from "@/components/navigation/appNavigation";
import IemisSettingsPanel from "@/components/settings/IemisSettingsPanel";
import { actions, draw, words } from "../helpers/drawnScreen";

const tabsOf = (html) => [...html.matchAll(/<a [^>]*>[^<]*/g)].map(([tag]) => ({
  text: tag.replace(/<[^>]*>/, ""),
  href: tag.match(/href="([^"]*)"/)?.[1].replaceAll("&amp;", "&"),
  current: /aria-current="page"/.test(tag),
}));
const current = (html) => tabsOf(html).filter((tab) => tab.current).map((tab) => tab.text);

describe("the row of tabs", () => {
  const html = draw(<SettingsTabs label="Settings" active="security" hrefOf={(id) => `/student/account?tab=${id}`} tabs={[["personal", "Personal info"], ["security", "Security"]]} />);

  it("opens each part by its own address and marks the open one", () => {
    expect(tabsOf(html)).toEqual([
      { text: "Personal info", href: "/student/account?tab=personal", current: false },
      { text: "Security", href: "/student/account?tab=security", current: true },
    ]);
  });
});

describe("four tabs on a phone", () => {
  const row = (...names) => draw(<SettingsTabs active="a" hrefOf={(id) => `/x?tab=${id}`} tabs={names.map((name) => [name, name])} />);

  it("stand two by two, not three and a wide one", () => {
    expect(row("a", "b", "c", "d")).toMatch(/<nav[^>]*class="[^"]*max-sm:grid-cols-2/);
    expect(row("a", "b")).not.toContain("grid-cols");
    expect(row("a", "b", "c", "d", "e")).not.toContain("grid-cols");
  });
});

describe("the school's Settings", () => {
  const settings = SCHOOL_NAV_LINKS.find((link) => link.name === "Settings");
  const row = (tab, section) => draw(<ScreenTabs links={SCHOOL_NAV_LINKS} pathname="/school/dashboard" currentTab={tab} section={section} />);

  it("has every part in one row, not a second row inside the page", () => {
    expect(settings.tabs.map(([label]) => label)).toEqual([
      "School details", "Academic Setup", "Sections", "Subjects", "Admission", "Website", "Security", "Notifications", "History",
    ]);
  });

  it("marks the part that is open, also from an older link", () => {
    expect(current(row("settings"))).toEqual(["School details"]);
    expect(current(row("settings", "admission"))).toEqual(["Admission"]);
    expect(current(row("settings", "profile"))).toEqual(["School details"]);
    expect(current(row("subjects"))).toEqual(["Subjects"]);
  });

  it("stays lit in the menu on every part", () => {
    for (const tab of ["settings", "sections", "subjects", "history"]) expect(isNavLinkActive(settings, "/school/dashboard", tab)).toBe(true);
  });

  it("is not mixed up with the parts of another screen", () => {
    expect(row("notices", "school")).toBe("");
    expect(current(row("students", "security"))).toEqual(["List"]);
  });
});

describe("the school's IEMIS number", () => {
  it("is just the number once it is saved", () => {
    const html = draw(<IemisSettingsPanel value="DEMO-0001" />);
    expect(words(html)).toBe("IEMIS number DEMO-0001 Edit");
  });

  it("says what it is, and what is missing, while there is none", () => {
    const html = draw(<IemisSettingsPanel value="" />);
    expect(words(html)).toContain("The number the government gave your school. It is printed on every report card.");
    expect(words(html)).toContain("Not entered yet");
    expect(actions(html)).toEqual(["Save"]);
  });
});
