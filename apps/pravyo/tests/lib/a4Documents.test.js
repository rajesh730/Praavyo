// Every printed or downloaded document is a complete A4 page (owner, 2026-12-26).
import fs from "node:fs";
import path from "node:path";

const read = (...parts) => fs.readFileSync(path.join(__dirname, "..", "..", ...parts), "utf8");

describe("documents on A4", () => {
  const css = read("app", "cas.css");
  const print = css.slice(css.lastIndexOf("@media print"));
  const rule = (source, selector) => source.split("\n").find((line) => line.trim().startsWith(`${selector} {`)) || "";

  it("prints report cards and access cards on the whole page, with nothing else on it", () => {
    expect(print).toContain("@page a4-full { size: A4 portrait; margin: 0; }");
    expect(rule(print, "body:has(.cas-a4, .a4-card)")).toContain("page: a4-full");
    const card = rule(print, ".cas-a4, .cas-a4-scale .cas-a4.cas-a4");
    for (const part of ["width: 210mm", "min-height: 1122px", "padding: 10mm", "print-color-adjust: exact"]) expect(card).toContain(part);
    expect(print).toMatch(/:not\(\.cas-a4, \.a4-card, \.a4-after, :has\(\.cas-a4, \.a4-card\)\) \{ display: none !important; \}/);
  });

  it("gives a report card the same frame on screen, on paper and in the PDF", () => {
    expect(rule(css, ".cas-a4")).toContain("padding: 10mm");
    expect(rule(css, ".cas-a4.pdf-capture")).toContain("padding: 10mm !important");
    expect(rule(css, "html.pdf-root")).toContain("font-size: 16px !important");
  });

  it("marks every access card as a full page", () => {
    for (const file of [["components", "school", "ParentAccessCard.js"], ["components", "school", "PrintableAccessCard.js"], ["app", "school", "teachers", "card", "page.js"]]) {
      expect(read(...file)).toMatch(/<article className="[^"]*\ba4-card\b/);
    }
  });

  it("splits a portfolio into A4 pages instead of shrinking it onto one", () => {
    expect(read("app", "portfolio", "export", "page.js")).toContain("downloadA4Pages(");
    expect(rule(css, ".a4-flow")).toMatch(/width: 210mm; height: 297mm;/);
  });

  it("prints the assisted parent view without the page behind it", () => {
    const dialog = read("components", "school", "AssistedAccessDialog.js");
    expect(dialog).toContain("document.body,");
    expect(dialog).toContain("print-alone");
  });
});
