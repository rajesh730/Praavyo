import { freeTrainingEmail } from "@/lib/freeTraining/trainingEmail";
import { organisationWelcomeEmail, studentWelcomeEmail, teacherWelcomeEmail } from "@/lib/infrastructure/memberWelcomeEmail";
import { phaseAt } from "@/lib/freeTraining/training";
import { schoolReceivedEmail, schoolWelcomeEmail } from "@/lib/infrastructure/schoolWelcomeEmail";

const EMAILS = new Map([
  ["welcome", schoolWelcomeEmail],
  ["received", schoolReceivedEmail],
  ["student", studentWelcomeEmail],
  ["school-student", (email) => studentWelcomeEmail({ ...email, bySchool: true })],
  ["teacher", teacherWelcomeEmail],
  ["organisation", organisationWelcomeEmail],
  ["training", (email) => freeTrainingEmail({ ...email, phase: phaseAt(Date.now()) })],
]);

/** A welcome email in the other language, opened from the link at its top. It names nobody. */
export function GET(request) {
  const { origin, searchParams } = new URL(request.url);
  const write = EMAILS.get(searchParams.get("mail")) || schoolWelcomeEmail;
  const { html } = write({ siteUrl: process.env.NEXT_PUBLIC_SITE_URL || origin, language: searchParams.get("lang") });
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex" } });
}
