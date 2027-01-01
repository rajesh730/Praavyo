// Makes DEMO-CV.html: five CV designs with invented students. node docs/design/student-cv/build.mjs
import { readFileSync, writeFileSync } from "node:fs";
import QR from "qrcode";
const here = new URL(".", import.meta.url), app = new URL("../../../apps/pravyo/", here);
const font = (family, file, weight, style = "normal") => `@font-face{font-family:"${family}";font-weight:${weight};font-style:${style};src:url(data:font/woff2;base64,${readFileSync(new URL(file, app)).toString("base64")}) format("woff2")}`;
const fonts = [
  ...[400, 500, 600, 700].map((w) => font("Mukta", `app/fonts/Mukta-latin-${w}.woff2`, w)),
  font("Garamond", "components/certificates/fonts/EBGaramond-latin.woff2", "400 800"),
  font("Figtree", "app/fonts/Figtree-latin.woff2", "300 900"), font("Jakarta", "app/fonts/PlusJakartaSans-latin.woff2", "200 800"),
].join("");
const qr = await QR.toString("https://www.praavyo.com", { type: "svg", margin: 0 });
writeFileSync(new URL("DEMO-CV.html", here), readFileSync(new URL("demo.src.html", here), "utf8").replace("/*FONTS*/", () => fonts).replace("__QR__", () => JSON.stringify(qr)));
