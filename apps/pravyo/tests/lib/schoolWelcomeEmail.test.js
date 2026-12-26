import { existsSync } from "node:fs";
import { join } from "node:path";
import { GET } from "@/app/welcome/route";
import { schoolReceivedEmail, schoolWelcomeEmail } from "@/lib/infrastructure/schoolWelcomeEmail";
import { EMPTY_REGISTRATION, registrationPayload } from "@/lib/schools/schoolRegistration";

const about = { schoolName: " Hill  School ", principalName: "Sita Rai", siteUrl: "https://www.praavyo.com" };
const mail = (extra) => schoolWelcomeEmail({ ...about, language: "en", ...extra });
const every = ["ne", "en"].flatMap((language) => [schoolWelcomeEmail({ ...about, language }), schoolReceivedEmail({ ...about, language })]);

it("welcomes the school by name, with its sign-in link, also without pictures", () => {
  const { subject, html, text } = mail();
  expect(subject).toBe("Welcome to Praavyo, Hill School");
  for (const part of [html, text]) {
    expect(part).toContain("Dear Sita Rai,");
    expect(part).toContain("https://www.praavyo.com/login");
    expect(part).toContain("https://www.praavyo.com/install");
  }
  expect(mail({ principalName: "" }).text).toContain("Dear Hill School team,");
});

it("writes in English unless the school chose Nepali", () => {
  for (const language of [undefined, "en", "xx"]) expect(mail({ language }).html).toContain('<html lang="en">');
  expect(mail().html).toContain("नेपालीमा पढ्नुहोस्");
  {
    const { subject, html, text } = mail({ language: "ne" });
    expect(subject).toBe("प्राव्योमा स्वागत छ, Hill School");
    expect(html).toContain('<html lang="ne">');
    expect(text).toContain("आदरणीय Sita Rai ज्यू,");
    expect(text).not.toMatch(/Dear|Sign in|Thank you/);
  }
  expect(mail({ language: "ne", principalName: "" }).text).toContain("आदरणीय Hill School परिवार,");
  expect(EMPTY_REGISTRATION.emailLanguage).toBe("en");
  expect(registrationPayload({ ...EMPTY_REGISTRATION, emailLanguage: "ne" }).emailLanguage).toBe("ne");
});

it("leaves nothing unfilled in any email", () => {
  for (const { subject, html, text } of every) expect(subject + html + text).not.toMatch(/\bPravyo\b|undefined|null|\$\{|\[object/);
});

it("opens the same email in the other language, without naming a school", async () => {
  for (const { html } of every) {
    const link = html.match(/href="(https:\/\/www\.praavyo\.com\/welcome[^"]*)"/)[1].replace("&amp;", "&");
    const response = GET(new Request(link));
    const page = await response.text();
    expect(page).toContain(`<html lang="${new URL(link).searchParams.get("lang")}">`);
    expect(html).not.toContain(page.match(/<html lang="..">/)[0]);
    expect(page.includes("/install")).toBe(html.includes("/install"));
    expect(page).not.toMatch(/Hill School|Sita Rai/);
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
  }
});

it("links only to pages that exist", () => {
  for (const { html } of every) {
    const paths = [...html.matchAll(/href="https:\/\/www\.praavyo\.com(\/[^"?]*)?[^"]*"/g)].map(([, path = "/"]) => path);
    expect(paths.length).toBeGreaterThan(6);
    for (const path of paths) expect(["page.js", "route.js"].some((file) => existsSync(join(process.cwd(), "app", path, file)) || existsSync(join(process.cwd(), "app/(auth)", path, file)))).toBe(true);
  }
});

it("shows a typed name as text, never as code or a second line in the subject", () => {
  const { subject, html } = mail({ schoolName: "A <b>&\nB", principalName: "<script>" });
  expect(subject).toBe("Welcome to Praavyo, A <b>& B");
  expect(html).toContain("A &lt;b&gt;&amp; B");
  expect(html).not.toMatch(/<script>|<b>/);
});
