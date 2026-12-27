import AlertsPopup, { asksForAlerts } from "@/components/notifications/AlertsPopup";
import { createTranslator } from "@/lib/parents/parentI18n";
import { draw } from "../helpers/drawnScreen";

describe("the popup that asks for notifications", () => {
  it("opens when alerts are not on, until it is closed", () => {
    for (const phase of ["ask", "blocked", "ios"]) {
      expect(asksForAlerts({ phase })).toBe(true);
      expect(asksForAlerts({ phase, dismissed: true })).toBe(false);
    }
  });

  it("stays away when alerts are on, turned off in Settings, or impossible here", () => {
    for (const phase of ["loading", "on", "off", "unconfigured", "unsupported", "error"]) {
      expect(asksForAlerts({ phase })).toBe(false);
    }
  });

  it("offers Allow only when pressing it can work", () => {
    expect(draw(<AlertsPopup phase="ask" />)).toContain("Allow notifications</button>");
    expect(draw(<AlertsPopup phase="blocked" />)).not.toContain("Allow notifications</button>");
    expect(draw(<AlertsPopup phase="ios" />)).toContain("Add to Home Screen");
  });

  it("speaks Nepali to parents who chose it", () => {
    const html = draw(<AlertsPopup phase="ask" t={createTranslator("ne")} />);
    expect(html).toContain("अहिले होइन");
    expect(html).not.toContain("Not now");
  });
});
