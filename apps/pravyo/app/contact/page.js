import Link from "next/link";
import InfoPageShell, {
  InfoSection,
  SUPPORT_EMAIL,
} from "@/components/public/InfoPageShell";

export const metadata = {
  alternates: { canonical: "/contact" },
  title: "Contact",
  description: "Write to the Praavyo team in Nepal about your school, your account or a problem. We answer by email.",
};

export default function ContactPage() {
  return (
    <InfoPageShell
      title="Contact us"
    >
      <InfoSection title="Email us">
        <p>
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="font-semibold text-brand-strong hover:underline"
          >
            {SUPPORT_EMAIL}
          </a>
        </p>
        <p>We usually reply in one or two working days.</p>
      </InfoSection>

      <InfoSection title="Put your school on Praavyo">
        <p>We check every new school, then email you when you can sign in.</p>
        <p>
          <Link
            href="/register/school"
            className="btn btn-primary inline-flex items-center gap-2 transition-colors"
          >
            Register your school
          </Link>
        </p>
      </InfoSection>

      <InfoSection title="Already using Praavyo?">
        <ul>
          <li>
            <strong>Schools:</strong> send your question from Feedback, after signing in. Forgot your password? Email us.
          </li>
          <li>
            <strong>Students and teachers without a password:</strong>{" "}
            <Link href="/forgot-password" className="font-semibold text-brand-strong hover:underline">Forgot password</Link>, or ask your school office.
          </li>
          <li>
            <strong>Parents:</strong> ask your child&apos;s school first. It also gives you a new Parent Card.
          </li>
        </ul>
      </InfoSection>
    </InfoPageShell>
  );
}
