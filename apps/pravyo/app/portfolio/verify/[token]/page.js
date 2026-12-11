import PortfolioIssuerReview from "@/components/portfolio/PortfolioIssuerReview";
import PublicSiteNav from "@/components/public/PublicSiteNav";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Confirm a portfolio record",
  description: "Confirm or decline a record someone added to their Praavyo portfolio.",
  robots: { index: false, follow: false },
};

/**
 * Opened from the email an organisation receives when someone asks it to
 * confirm a portfolio entry. No account needed: the link is the credential.
 */
export default async function PortfolioVerifyPage({ params }) {
  const { token } = await params;
  return (
    <main className="min-h-screen bg-surface-2 pb-24 text-ink">
      <PublicSiteNav active="home" />
      <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6">
        <PortfolioIssuerReview token={token} />
      </div>
    </main>
  );
}
