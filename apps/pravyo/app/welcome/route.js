import { schoolReceivedEmail, schoolWelcomeEmail } from "@/lib/infrastructure/schoolWelcomeEmail";

/** A school's email in the other language, opened from the link at its top. It names no school. */
export function GET(request) {
  const { origin, searchParams } = new URL(request.url);
  const write = searchParams.get("mail") === "received" ? schoolReceivedEmail : schoolWelcomeEmail;
  const { html } = write({ siteUrl: process.env.NEXT_PUBLIC_SITE_URL || origin, language: searchParams.get("lang") });
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex" } });
}
