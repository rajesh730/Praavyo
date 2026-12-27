import EmailSignIn from "@/components/auth/EmailSignIn";

export const metadata = {
  title: "Signing you in",
  robots: { index: false, follow: false },
};

export default function EmailSignInPage() {
  return <EmailSignIn />;
}
