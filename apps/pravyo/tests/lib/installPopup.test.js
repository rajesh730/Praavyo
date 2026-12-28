import { InstallBox, asksToday } from "@/components/pwa/InstallPopup";
import { draw, words } from "../helpers/drawnScreen";

it("asks once a day, and never again after 'I have added it'", () => {
  expect(asksToday(null, "2026-12-28")).toBe(true);
  expect(asksToday("2026-12-28", "2026-12-28")).toBe(false);
  expect(asksToday("2026-12-28", "2026-12-29")).toBe(true);
  expect(asksToday("done", "2026-12-29")).toBe(false);
});

it("has an install button where the browser can install, and the steps on an iPhone", () => {
  const android = words(draw(<InstallBox mode="prompt" />));
  expect(android).toContain("Install app");
  expect(android).not.toContain("Tap Share");
  const iphone = words(draw(<InstallBox mode="ios" />));
  expect(iphone).toContain("Add to Home Screen");
  expect(iphone).toContain("I have added it");
  expect(iphone).not.toContain("Install app");
});

it("speaks Nepali to parents who chose it", () => {
  const html = words(draw(<InstallBox mode="prompt" language="ne" />));
  expect(html).toContain("एप राख्नुहोस्");
  expect(html).not.toContain("Not now");
});
