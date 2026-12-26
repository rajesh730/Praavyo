// A certificate must leave the printer and the PDF looking like the screen.
import fs from "node:fs";
import path from "node:path";
import { holdTextSizes } from "@pravyo/cas/lib/client/pdfDownload";

const read = (...parts) => fs.readFileSync(path.join(__dirname, "..", "..", ...parts), "utf8");

describe("certificates on paper and in a PDF", () => {
  const css = read("app", "cas.css");
  const print = css.slice(css.lastIndexOf("@media print"));

  it("prints one full A4 page in colour, whatever the screen size", () => {
    expect(read("components", "certificates", "CertificateViewport.js")).toContain("@page { size: A4 portrait; margin: 0; }");
    const viewport = print.match(/\.certificate-viewport \{[^}]*\}/)[0];
    for (const rule of ["width: 794px !important", "height: 1122px !important", "print-color-adjust: exact"]) expect(viewport).toContain(rule);
    expect(print).toMatch(/\.certificate-viewport-inner \{ transform: none !important; \}/);
    expect(print).toMatch(/\.certificate-print-page \+ \.certificate-print-page \{ break-before: page; \}/);
  });

  it("holds the real text sizes while the PDF is drawn, then puts the page back", () => {
    const element = (size, style) => {
      const attributes = style ? { style } : {};
      return {
        size,
        style: { setProperty: (name, value, priority) => { attributes.style = `${name}: ${value} !${priority}`; } },
        getAttribute: (name) => attributes[name] ?? null,
        setAttribute: (name, value) => { attributes[name] = value; },
        removeAttribute: (name) => { delete attributes[name]; },
      };
    };
    const name = element("13.6px", "color: red");
    const code = element("10px");
    const sheet = { ...element("15px"), querySelectorAll: () => [name, code] };
    global.window = { getComputedStyle: ({ size }) => ({ fontSize: size }) };
    try {
      const release = holdTextSizes(sheet);
      expect([sheet, name, code].map((item) => item.getAttribute("style"))).toEqual(["15px", "13.6px", "10px"].map((size) => `font-size: ${size} !important`));
      release();
      expect([sheet, name, code].map((item) => item.getAttribute("style"))).toEqual([null, "color: red", null]);
    } finally {
      delete global.window;
    }
  });
});
