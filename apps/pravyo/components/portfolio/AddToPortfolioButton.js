import { Check, Plus } from "lucide-react";

/** On a certificate: put it in the portfolio, or say it is there already. */
export default function AddToPortfolioButton({ id, portfolio, className = "" }) {
  const row = portfolio.certificates?.find((item) => item.id === id);
  if (!row) return null;
  if (row.added) {
    return <span className={`inline-flex items-center justify-center gap-1.5 text-sm font-semibold text-success ${className}`}><Check aria-hidden size={16} /> In my portfolio</span>;
  }
  return (
    <button type="button" disabled={portfolio.busy} onClick={() => portfolio.add([id])} className={`btn btn-soft btn-sm inline-flex items-center justify-center gap-1.5 ${className}`}>
      <Plus aria-hidden size={16} /> Add to portfolio
    </button>
  );
}
