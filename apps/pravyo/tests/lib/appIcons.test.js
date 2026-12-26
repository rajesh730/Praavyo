// The app's own pictures: the start screen, the home-screen icon and the
// small mark in the phone's status bar. Android puts a see-through icon on
// black, so every icon it may use for those must be solid.
import fs from "node:fs";
import path from "node:path";
import manifest from "@/app/manifest";
import { metadata } from "@/app/layout";
import { LAUNCH_BACKGROUND } from "@/components/brand/launchMark";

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

describe("app icons", () => {
  const { icons, background_color: background } = manifest();

  it("starts on the navy the icons are painted on, the same as the animated opening", () => {
    expect(background).toBe(LAUNCH_BACKGROUND);
  });

  it("lists only solid pictures of the size it says", () => {
    expect(icons.length).toBeGreaterThan(0);
    for (const icon of icons) {
      const png = readPng(icon.src);
      expect({ src: icon.src, sizes: `${png.width}x${png.height}`, seeThrough: png.seeThrough })
        .toEqual({ src: icon.src, sizes: icon.sizes, seeThrough: false });
    }
  });

  it("has the sizes Android asks for, and a separate one it may crop", () => {
    const plain = icons.filter((icon) => (icon.purpose || "any") === "any");
    const cropped = icons.filter((icon) => icon.purpose === "maskable");
    expect(plain.map((icon) => icon.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(cropped.map((icon) => icon.sizes)).toEqual(["512x512"]);
    expect(plain.map((icon) => icon.src)).not.toContain(cropped[0].src);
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
