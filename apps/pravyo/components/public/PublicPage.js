import PublicExplorePanel from "@/components/public/PublicExplorePanel";
import PublicSiteNav from "@/components/public/PublicSiteNav";
import PublicSmallPrint from "@/components/public/PublicSmallPrint";

/**
 * The frame of every public page: the top bar, the bottom bar of a phone, and
 * on a computer the menu beside it.
 */
export default function PublicPage({ active, children }) {
  return (
    <main className="min-h-screen overflow-x-clip bg-surface-2 pb-28 text-ink xl:pb-10">
      <PublicSiteNav active={active} />
      <div className="mx-auto grid max-w-[1500px] gap-5 px-4 py-4 sm:px-6 sm:py-5 xl:grid-cols-[230px_minmax(0,1fr)]">
        <PublicExplorePanel active={active} />
        <div className="min-w-0 space-y-4">{children}</div>
      </div>
      <PublicSmallPrint className="flex justify-center gap-6 text-sm text-muted xl:hidden" />
    </main>
  );
}
