import { AuthTopBar } from "@/components/auth/AuthShell";
import PublicPage from "@/components/public/PublicPage";
import { Skeleton } from "@/components/shared/Skeletons";
import PageHeader from "@/components/ui/PageHeader";

/**
 * What a public page shows while it loads: the real top bar, menu and title,
 * and grey shapes where its own content will stand. Each has the shape of its
 * page, so nothing jumps when the page arrives.
 */
const times = (count, draw) => Array.from({ length: count }, (_, at) => draw(at));
const Waiting = () => <p role="status" className="sr-only">Loading</p>;

function Lines({ count = 3 }) {
  return <div className="space-y-2.5">{times(count, (at) => <Skeleton key={at} className={`h-3.5 ${at === count - 1 ? "w-2/3" : "w-full"}`} />)}</div>;
}

/** Rows like those of schools, events and trainings. */
function Rows({ count = 6 }) {
  return (
    <div className="list divide-y divide-line">
      {times(count, (at) => (
        <div key={at} className="list-row">
          <Skeleton className="h-12 w-12 shrink-0" />
          <div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-4 w-3/5" /><Skeleton className="h-3 w-2/5" /></div>
        </div>
      ))}
    </div>
  );
}

/** Cards like those of student writing, one under the other. */
export function WritingCardsSkeleton({ count = 4 }) {
  return (
    <div className="grid gap-3">
      {times(count, (at) => (
        <div key={at} className="card p-4">
          <div className="mb-3 flex items-center gap-2.5">
            <Skeleton className="h-9 w-9 shrink-0" />
            <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-32" /><Skeleton className="h-3 w-48" /></div>
          </div>
          <Lines />
        </div>
      ))}
    </div>
  );
}

export function HomeLoading() {
  const title = <Skeleton className="mb-3 mt-2 h-5 w-36" />;
  return (
    <PublicPage active="home">
      <Waiting />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-5"><Skeleton className="h-60" /><div>{title}<WritingCardsSkeleton /></div></div>
        <div className="space-y-5 max-lg:hidden"><div>{title}<Rows count={3} /></div><div>{title}<Rows count={4} /></div></div>
      </div>
    </PublicPage>
  );
}

/** A page that is its title and a list; `writing` when the list is of cards. */
export function ListLoading({ active, title, writing = false }) {
  return (
    <PublicPage active={active}>
      <Waiting />
      <PageHeader title={title} />
      {writing ? <WritingCardsSkeleton /> : <Rows />}
    </PublicPage>
  );
}

/** One event, school, person or story: the way back, its name, then its text. */
export function DetailLoading({ active }) {
  return (
    <PublicPage active={active}>
      <Waiting />
      <div className="card p-4 sm:p-6">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="mt-5 h-7 w-3/4 max-w-lg" />
        <Skeleton className="mb-6 mt-3 h-4 w-1/2 max-w-xs" />
        <Lines count={5} />
      </div>
      <Rows count={3} />
    </PublicPage>
  );
}

/** A certificate: one sheet of paper. */
export function DocumentLoading() {
  return <div className="mx-auto max-w-5xl p-4"><Waiting /><Skeleton className="aspect-[1.414] w-full" /></div>;
}

/** Signing in, registering and a new password: one card in the middle. */
export function FormLoading() {
  return (
    <div>
      <AuthTopBar />
      <Waiting />
      <div className="flex justify-center px-4 pb-12">
        <div className="card w-full p-4 sm:max-w-md sm:p-6">
          <Skeleton className="mx-auto h-10 w-10" />
          <Skeleton className="mx-auto mb-6 mt-3 h-6 w-48" />
          <div className="space-y-4">{times(4, (at) => <Skeleton key={at} className="h-11" />)}</div>
        </div>
      </div>
    </div>
  );
}
