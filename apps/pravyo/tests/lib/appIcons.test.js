// The app's own pictures: the start screen, the home-screen icon and the
// small mark in the phone's status bar. Android puts a see-through icon on
// black, so every icon it may use for those must be solid.
import fs from "node:fs";
import path from "node:path";
import manifest from "@/app/manifest";
import { metadata } from "@/app/layout";
import { appIconsFor } from "@/lib/shared/appIcons";
import { LAUNCH_BACKGROUND } from "@/components/brand/launchMark";

let mockUserAgent = "";
jest.mock("next/headers", () => ({ headers: async () => new Map([["user-agent", mockUserAgent]]) }));
jest.mock("next/font/local", () => () => ({ variable: "", className: "" }));
jest.mock("@/app/globals.css", () => ({}), { virtual: true });

const PUBLIC = path.join(__dirname, "..", "..", "public");

/** Size and see-through parts of a PNG, read from its own header. */
function readPng(src) {
  const file = path.join(PUBLIC, src.split("?")[0]);
  const bytes = fs.readFileSync(file);
  const colourType = bytes[25];
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
    seeThrough: colourType === 4 || colourType === 6 || bytes.includes(Buffer.from("tRNS")),
  };
}

const CHROME = "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0";
const DEVICES = {
  chromeAndroid: `Mozilla/5.0 (Linux; Android 10; K) ${CHROME} Mobile Safari/537.36`,
  samsung: `Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36`,
  firefoxAndroid: "Mozilla/5.0 (Android 14; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0",
  windows: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) ${CHROME} Safari/537.36`,
  unknown: "",
};
const isBlank = (icon) => file(icon).startsWith("/app-start-");
const file = (icon) => icon.src.split("?")[0];
const cropped = (icons) => icons.filter((icon) => icon.purpose === "maskable");

/** The icon Chrome takes for a wanted size (blink manifest_icon_selector.cc). */
function chromePick(icons, ideal) {
  let best = null;
  let bestDelta = -Infinity;
  for (const icon of icons) {
    const delta = parseInt(icon.sizes, 10) - ideal;
    if (delta < 0 && bestDelta > 0) continue;
    if (!best || (delta > 0 && bestDelta < 0) || Math.abs(delta) <= Math.abs(bestDelta)) [best, bestDelta] = [icon, delta];
  }
  return best;
}

describe("app icons", () => {
  it("starts on the navy of the animated opening, with the icons of the device that asks", async () => {
    mockUserAgent = DEVICES.windows;
    const { icons, background_color: background } = await manifest();
    expect(background).toBe(LAUNCH_BACKGROUND);
    expect(icons).toEqual(appIconsFor(DEVICES.windows));
  });

  it.each(Object.keys(DEVICES))("lists pictures of the size it says, in the sizes an install needs (%s)", (device) => {
    const icons = appIconsFor(DEVICES[device]);
    for (const icon of icons) {
      const png = readPng(icon.src);
      expect({ src: icon.src, sizes: `${png.width}x${png.height}` }).toEqual({ src: icon.src, sizes: icon.sizes });
      // Only a computer may get see-through corners.
      if (device !== "windows" || icon.purpose === "maskable") expect(png.seeThrough).toBe(false);
    }
    const plain = icons.filter((icon) => icon.purpose === "any").map((icon) => icon.sizes);
    expect(plain).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(cropped(icons).length).toBeGreaterThan(0);
  });

  it("shows no still logo before the opening, and always a real icon on the home screen (Chrome on Android)", () => {
    const icons = cropped(appIconsFor(DEVICES.chromeAndroid));
    const px = (dp, dpi) => Math.round((dp * dpi) / 160);
    for (const dpi of [320, 420, 440, 450, 480, 560, 640]) {
      expect({ dpi, blank: isBlank(chromePick(icons, px(128, dpi))) }).toEqual({ dpi, blank: true });
    }
    for (const dpi of [160, 213, 240, 260, 280, 300, 320, 340, 360, 374, 400, 420, 440, 450, 462, 480, 495, 510, 540, 560, 600, 640]) {
      expect({ dpi, blank: isBlank(chromePick(icons, px(83, dpi))) }).toEqual({ dpi, blank: false });
    }
  });

  it("never gives the empty picture to another browser", () => {
    for (const device of ["samsung", "firefoxAndroid", "windows", "unknown"]) {
      expect(appIconsFor(DEVICES[device]).some(isBlank)).toBe(false);
    }
  });

  it("gives the browser and the iPhone files that exist", () => {
    const listed = [...metadata.icons.icon, ...metadata.icons.apple].map((icon) => icon.url.split("?")[0]);
    for (const src of listed.filter((url) => url.endsWith(".png"))) expect(fs.existsSync(path.join(PUBLIC, src))).toBe(true);
  });

  it("shows alerts with a solid picture and a see-through status bar mark", () => {
    const worker = fs.readFileSync(path.join(PUBLIC, "sw.js"), "utf8");
    const icon = worker.match(/icon: payload\.icon \|\| "([^"]+)"/)[1];
    const badge = worker.match(/badge: "([^"]+)"/)[1];
    expect(readPng(icon).seeThrough).toBe(false);
    // The status bar draws only the shape, so a solid square would be a block.
    expect(readPng(badge)).toEqual({ width: 96, height: 96, seeThrough: true });
  });
});
