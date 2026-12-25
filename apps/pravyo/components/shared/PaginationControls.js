/**
 * The pages of a long list: "21–40 of 148", Previous and Next; nothing when there
 * is one page. `inCard`: under the rows of the same card, after a line.
 */
export default function PaginationControls({
  currentPage,
  totalPages,
  onPageChange,
  totalItems,
  start,
  end,
  inCard = false,
}) {
  if (totalPages <= 1) return null;

  const goToPage = (page) => {
    const nextPage = Math.min(Math.max(page, 1), totalPages);
    onPageChange(nextPage);
  };

  return (
    <nav
      aria-label="Pagination"
      className={`flex items-center justify-between gap-2 ${inCard ? "border-t border-line px-4 py-3" : "mt-3"}`}
    >
      <p className="text-sm text-muted">
        {typeof totalItems === "number"
          ? <><span className="font-semibold text-ink">{start || 0}–{end || 0}</span> of {totalItems}</>
          : <>Page <span className="font-semibold text-ink">{currentPage}</span> of {totalPages}</>}
      </p>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => goToPage(currentPage - 1)}
          disabled={currentPage === 1}
          className="btn btn-secondary btn-sm"
        >
          Previous
        </button>
        <button
          type="button"
          onClick={() => goToPage(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="btn btn-secondary btn-sm"
        >
          Next
        </button>
      </div>
    </nav>
  );
}
