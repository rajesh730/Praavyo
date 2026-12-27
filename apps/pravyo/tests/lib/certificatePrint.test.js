// A certificate must leave the printer and the PDF looking like the screen.
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { QrSquares } from "@/components/certificates/CertificateSheet";
import { holdTextSizes } from "@pravyo/cas/lib/client/pdfDownload";

const read = (...parts) => fs.readFileSync(path.join(__dirname, "..", "..", ...parts), "utf8");

describe("certificates on paper and in a PDF", () => {
  const css = read("app", "cas.css");
  const print = css.slice(css.lastIndexOf("@media print"));

  it("prints one page in colour, as large as the printer's own space allows", () => {
    expect(read("components", "certificates", "CertificateViewport.js")).toContain("@page { size: A4 portrait; margin: 0; }");
    // In one piece: a page break inside moved the dates onto the blue band.
    expect(print).toMatch(/\.certificate-viewport \{[^}]*contain: strict;[^}]*print-color-adjust: exact/);
    expect(print).toMatch(/\.certificate-viewport \{ width: 100vw !important; height: calc\(100vh - 1px\) !important; --certificate-fit: min\(/);
    expect(print).toMatch(/\.certificate-viewport-inner \{[^}]*scale\(var\(--certificate-fit, 1\)\) !important/);
    expect(print).toMatch(/\.certificate-print-page \+ \.certificate-print-page \{ break-before: page; \}/);
  });

  it("draws the QR code as solid squares, not thin lines", () => {
    const html = renderToStaticMarkup(<QrSquares text="https://www.praavyo.com/verify?code=EGT-2026-A799C1" />);
    expect(html).toContain('<path d="M0 0h7v1H0z');
    expect(html).not.toContain("stroke");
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
