import Link from "next/link";
import PravyoLogo from "@/components/brand/PravyoLogo";

/** The way back from a page before signing in. */
export function AuthTopBar() {
  return (
    <div className="mx-auto flex max-w-5xl px-4 py-3">
      <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand hover:underline">
        <span aria-hidden="true">←</span> Back to home
      </Link>
    </div>
  );
}

export function AuthCard({ title, description, children, footer, wide = false }) {
  return (
    <div className={`card w-full p-4 sm:p-6 ${wide ? "sm:max-w-2xl" : "sm:max-w-md"}`}>
      <div className="mb-4 text-center">
        <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-control bg-brand-soft">
          <PravyoLogo variant="icon" compact priority />
        </div>
        {title && <h1>{title}</h1>}
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {children}
      {footer && <div className="mt-4 border-t border-line pt-4">{footer}</div>}
    </div>
  );
}

export default function AuthShell({ title, description, children, footer, wide }) {
  return (
    <div>
      <AuthTopBar />
      <div className="flex items-center justify-center px-4 pb-12">
        <AuthCard title={title} description={description} footer={footer} wide={wide}>
          {children}
        </AuthCard>
      </div>
    </div>
  );
}
