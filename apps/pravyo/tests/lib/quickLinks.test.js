// Home's shortcuts and the phone's bottom bar stand on the same screen, so a
// shortcut to something already in the bar is wasted (owner, 2026-12-24).
import TodayPanel, { quickLinks } from "@/components/dashboard/TodayPanel";
import { getRoleNavigationLinks, getTabLinks, linkHrefs } from "@/components/navigation/appNavigation";
import { draw, linkTo } from "../helpers/drawnScreen";

jest.mock("@/lib/client/useWorkIndicators", () => ({ __esModule: true, default: () => ({ getCount: () => 0, loaded: true, error: "", loadIndicators: () => {} }) }));

const PEOPLE = [
  ["a school", "SCHOOL_ADMIN"],
  ["a teacher", "TEACHER"],
  ["an organiser", "ORGANIZER"],
];

describe.each(PEOPLE)("the shortcuts of %s", (_who, role) => {
  const menu = getRoleNavigationLinks(role);
  const bar = getTabLinks(role, menu);
  const shortcuts = quickLinks(role);

  it("fill one row of four", () => {
    expect(shortcuts).toHaveLength(4);
    expect(new Set(shortcuts.map(([, href]) => href)).size).toBe(4);
    expect(new Set(shortcuts.map(([label]) => label)).size).toBe(4);
  });

  it("never repeat a screen of the bottom bar", () => {
    const inBar = bar.map((link) => link.href);
    expect(shortcuts.map(([, href]) => href).filter((href) => inBar.includes(href))).toEqual([]);
  });

  it("open a screen this person has", () => {
    const pages = menu.flatMap(linkHrefs).map((href) => href.split("?")[0]);
    for (const [, href] of shortcuts) {
      const page = href.split("?")[0];
      expect(pages.some((known) => page === known || page.startsWith(`${known}/`))).toBe(true);
    }
  });

  it("are the ones drawn on Home", () => {
    const html = draw(<TodayPanel role={role} />);
    for (const [label, href] of shortcuts) expect(linkTo(html, label)).toBe(href);
  });
});
